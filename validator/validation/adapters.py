import warnings
import numpy as np
import pandas as pd
from scipy.stats import theilslopes
from pytesmo.validation_framework.metric_calculators import \
    PairwiseIntercomparisonMetrics
from pytesmo.validation_framework.metric_calculators_adapters import SubsetsMetricsAdapter
from pytesmo.validation_framework.adapters import BasicAdapter, \
    ColumnCombineAdapter


class LayerMergeAdapter(ColumnCombineAdapter):
    """
    Folds several depth-layer columns of one dataset into a single series.

    Same constructor as the parent, but ``_adapt`` does one matrix product
    instead of a Python call per timestamp.

    The coefficients in ``func_kwargs['c']`` are already fully normalised and
    carry any kg/m² -> m³/m³ conversion, so the merge must not normalise again.
    ``skipna=False`` keeps the required semantics: a timestamp survives only if
    every contributing layer has data there.

    Two deliberate departures from the parent, worth knowing before reusing
    this: it calls ``BasicAdapter._adapt`` directly, because ``super()._adapt``
    *is* the slow row-wise path; and it ignores ``func`` entirely, reading the
    coefficients instead. It is the layer merge, not a general column combiner.
    """

    def _adapt(self, data):
        data = BasicAdapter._adapt(self, data)

        # keep the parent's contract for the empty case
        if data.empty:
            data[self.new_name] = None
            return data

        columns = data.columns if self.columns is None else self.columns
        coefficients = self.func_kwargs['c']

        data[self.new_name] = (data[columns] * coefficients).sum(
            axis=1, skipna=False)

        return data


class MergeSensorsAdapter(BasicAdapter):
    """
    Wraps the (filtered/adapted) ISMN reference reader. When reading a
    primary sensor that has merged sensors registered in `_merge_sensors`
    on the underlying ISMN_Interface (set per job by
    validation.register_station_selection from the `other_ids` job metadata),
    reads each merged
    sensor through the same filter/adapter chain and averages the
    requested variable across sensors, keeping only timestamps where all
    of them have data. If any sensor of a merged station (primary
    included) has no data after filtering, the whole station is read as
    empty, so that the validation reports it as "not enough data".
    Gpis registered in `_selection_failed` (stations that failed the
    tolerance selection) are read as empty in the same way.
    """

    def __init__(self, cls, variable, read_name=None):
        """
        Parameters
        ----------
        cls: object
            The fully filtered/adapted ISMN reader to wrap.
        variable: str
            Short name of the variable column to read and average.
        read_name: str, optional
            See :class:`pytesmo.validation_framework.adapters.BasicAdapter`.
        """
        super().__init__(cls, read_name=read_name)
        self.variable = variable

        base_reader = cls
        while hasattr(base_reader, "cls"):
            base_reader = base_reader.cls
        self._base_reader = base_reader

    def _empty(self):
        return pd.DataFrame(columns=[self.variable],
                            index=pd.DatetimeIndex([]), dtype=float)

    def _has_data(self, data):
        return data is not None and not data.empty \
            and self.variable in data.columns

    def _read_merged(self, read_func, gpi, *args, **kwargs):
        if int(gpi) in getattr(self._base_reader, "_selection_failed", set()):
            return self._empty()

        primary = read_func(gpi, *args, **kwargs)

        other_ids = getattr(self._base_reader, "_merge_sensors", {}).get(
            int(gpi), [])
        if not other_ids:
            return primary

        # every merged sensor must have data after filtering, otherwise the
        # station is read as empty (reported as "not enough data") instead
        # of being averaged over the remaining sensors only
        if not self._has_data(primary):
            return self._empty()

        dfs = [primary[[self.variable]]]
        for other_id in other_ids:
            other = read_func(other_id, *args, **kwargs)
            if not self._has_data(other):
                return self._empty()
            dfs.append(other[[self.variable]])

        # keep only timestamps where all sensors have a value (exact match,
        # no temporal tolerance), then average across sensors
        merged = pd.concat(dfs, axis=1, join="inner").dropna()
        averaged = merged.mean(axis=1)
        return averaged.to_frame(self.variable)

    def read(self, *args, **kwargs):
        return self._read_merged(self.cls.read, *args, **kwargs)

    def _adapt_custom(self, *args, **kwargs):
        return self._read_merged(
            getattr(self.cls, self.read_name), *args, **kwargs)
    
class StabilityMetricsAdapter(SubsetsMetricsAdapter):
    """
    Extend SubsetsMetricsAdapter to calculate additional stability metrics 
    (e.g., Theil-Sen slopes) for specific metrics across temporal subsets.
    """

    SUPPORTED_METRICS_FOR_SLOPES = ['R', 'BIAS', 'urmsd']

    def __init__(self, calculator, subsets, group_results='tuple'):
        """
        Initialize the StabilityMetricsAdapter.

        Parameters
        ----------
        calculator : Metric calculator instance (e.g., PairwiseIntercomparisonMetrics or TripleCollocationMetrics)
            The base metric calculator to adapt.
        subsets : dict[str, TsDistributor]
            Define subsets of data, with group names as keys and a data distributor as values.
        group_results: str, optional (default: 'tuple')
            How to group the results.
            - 'tuple' will group the results by (group, metric)
            - 'join' will join group and metric name with a '|'
        """
        super().__init__(calculator, subsets, group_results)

    def calc_metrics(self, data, gpi_info):
        """
        Calculate the base metrics for each subset, then calculate Theil-Sen slopes
        for specific metrics across all subsets that have a '|' in the key, except "bulk".

        Parameters
        ----------
        data : pandas.DataFrame
            Data with 2 columns: 'ref' (reference dataset) and 'other' (comparison dataset).
        gpi_info : tuple
            Grid point info (gpi, lon, lat).

        Returns
        -------
        dict :
            Dictionary containing calculated base metrics and Theil-Sen slopes.
        """
        dataset = self.result_template.copy()

        # First, calculate and store base metrics for each subset
        for setname, distr in self.subsets.items():
            if len(data.index) == 0:
                df = data
            else:
                df = distr.select(data)  # Filter data by the current subset

            # Calculate base metrics using the wrapped metric calculator
            base_metrics = self.cls.calc_metrics(df, gpi_info=gpi_info)

            # Store the base metrics in the dataset
            for metric, res in base_metrics.items():
                k = self._genname(setname, metric)
                dataset[k] = res

        # After storing all base metrics, calculate Theil-Sen slopes for specific metrics
        stability_metrics = self._calculate_stability_metrics(dataset)

        # Merge stability metrics into the dataset
        dataset.update(stability_metrics)

        return dataset

    def _calculate_stability_metrics(self, dataset):
        """
        Calculate Theil-Sen slopes for specific metrics ('R', 'BIAS', 'urmsd')
        across time subsets where the key contains a '|', except if the "year" part is 'bulk'.

        Parameters
        ----------
        dataset : dict
            Dictionary of base metrics for each time subset and metric.

        Returns
        -------
        dict :
            Dictionary containing Theil-Sen slopes for the specified metrics across time.
        """
        stability_results = {}

        # Group metrics by type (e.g., 'R', 'BIAS', 'urmsd') and fit Theil-Sen slopes across time
        metrics_by_type = {}

        for key, value in dataset.items():
            # Only process keys that contain a '|' and ignore the 'bulk' case
            if '|' in key:
                year, metric_name = key.split('|')

                # Skip entries where the "year" is labeled as "bulk"
                if year == "bulk":
                    continue

                # Only calculate Theil-Sen slopes for specific metrics
                if metric_name not in self.SUPPORTED_METRICS_FOR_SLOPES:
                    continue

                # Group the values by the metric name (e.g., 'R', 'BIAS', 'urmsd')
                if metric_name not in metrics_by_type:
                    metrics_by_type[metric_name] = []
                metrics_by_type[metric_name].append((int(year), value))  # Store year and value

        # Now calculate Theil-Sen slope for each supported metric type
        for metric_name, entries in metrics_by_type.items():
            # Sort entries by year
            sorted_entries = sorted(entries, key=lambda x: x[0])
            years = np.array([entry[0] for entry in sorted_entries])
            values = np.array([entry[1] for entry in sorted_entries])

            # mask where the values are not NaN
            flattened_values = values.flatten() 
            valid_mask = ~np.isnan(flattened_values)
            valid_years = years[valid_mask]
            valid_values = flattened_values[valid_mask] 

            #slopeurmsd is not as easy to read as slopeURMSD
            if metric_name == 'urmsd':
                metric_name = metric_name.upper()
            try:
                slope, _, _, _ = theilslopes(valid_values, valid_years)
                slope_per_decade = slope * 10

                # Store the slope results for this metric type
                stability_results[f'bulk|slope{metric_name}'] = np.array([slope_per_decade])

            except Exception as e:
                stability_results[f'bulk|slope{metric_name}'] = np.array([np.nan])
                warnings.warn(f"Failed to calculate Theil-Sen slope for {metric_name}: {e}")

        return stability_results


class CandidateMinusReferencePairwiseMetrics(PairwiseIntercomparisonMetrics):
    """
    PairwiseIntercomparisonMetrics that reports BIAS as
    mean(candidate) - mean(reference).

    pytesmo computes BIAS as mean(first column) - mean(second column), and the
    validation framework passes each pair sorted by dataset name, so the
    spatial reference ("0-...") is always the first column. The bias and its
    confidence interval are therefore negated here, after the parent has
    computed them.

    The input columns are deliberately not swapped instead: every other pairwise
    metric is symmetric in its two inputs, but pytesmo's Welford covariance
    update is not symmetric in floating point, so a swap would change R, RMSD,
    urmsd and the mse terms in their last bits. Negating afterwards keeps them
    bit-identical to the parent.

    Wrapped by the intra-annual and stability adapters, the subset BIAS values
    and the stability slope of BIAS follow the same convention.
    """

    def calc_metrics(self, data, gpi_info):
        # parameter names must stay `data` and `gpi_info`, callers pass them as
        # keywords
        result = super().calc_metrics(data, gpi_info)

        # new arrays, so neither the result template nor the parent's arrays
        # are modified in place; NaN stays NaN
        result["BIAS"] = -result["BIAS"]
        if "BIAS_ci_lower" in result and "BIAS_ci_upper" in result:
            lower = result["BIAS_ci_lower"]
            upper = result["BIAS_ci_upper"]
            result["BIAS_ci_lower"] = -upper
            result["BIAS_ci_upper"] = -lower

        return result
