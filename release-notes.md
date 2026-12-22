QA4SM v5.0.2 - Release notes 2026-12-22
======================================================
# Security updates
1. Backend: Django 5.2.20, Django REST framework 3.18.2, Pillow 13.0.0, GitPython 3.2.1,
   tornado 6.6.1, urllib3 2.8.0 and further dependency updates
2. Frontend: Angular 21.2.28, PrimeNG 21.1.10 and npm security fixes

QA4SM v5.0.1 - Release notes 2026-12-22
======================================================
# Improvements
1. RZSM validation: hint added to the ISMN depth tolerance selection
2. Updated user manual

# Bug fixes
1. Fix invisible tolerance suggestion text in dark mode


QA4SM v5.0.0 - Release notes 2026-12-04
======================================================
# Important change
1. Bias is now calculated as candidate - reference (sign inverted compared to previous versions).
   Results and the comparison module show a warning for validations run with the old bias sign.

# New features
1. Root Zone Soil Moisture (RZSM) validation
   - ISMN RZSM validation ("Merge stations into profile average"): ISMN sensors are matched to the
     RZSM product depth interval using configurable top and bottom depth tolerances instead of exact depths.
     A station is used if at least one sensor lies within the top and one within the bottom tolerance band;
     these sensors and all sensors in between are averaged into one profile time series per station.
   - Recommended tolerances are shown based on the selected depth span (25% of the span for the top,
     50% for the bottom tolerance); tolerance bands may not overlap.
   - Multi-layer product averaging: depth layers of CCI RZSM, C3S Root-Zone SM, ERA5, ERA5-Land and GLDAS
     can be merged into a weighted (or simple) average over the selected depth range, e.g. ERA5 0-7 cm and
     7-28 cm into 0-28 cm (only timestamps where all layers have data are kept).
2. Load settings button on published validations (opens the validate page with the same settings)
3. Download validation configuration
4. Validation ID shown in the results summary
5. Public API: file upload was added

# Improvements
1. Help page: new Reports section and updated texts; updated C3S description and user manual
2. Dataset depths stored in the database; updated fixtures and test data

# Bug fixes
1. Fix comparison module selection 



QA4SM v4.3.0 - Release notes 2026-11-18
======================================================
# Updates
1. Fix smap reader with extension 
2. Add dependabot config

QA4SM v4.2.1 - Release notes 2026-09-24
======================================================
# Updates
1. Add CCI RZSM rzsm_erd variable 
2. Update automated reports page
3. Update requirements.txt and package-lock.json

QA4SM v4.2.0 - Release notes 2026-09-17
======================================================
# Updates
1. Add Automated Validation Reports to Results section
2. Add Multiple Validations management
3. BugFix repeated datasets for non logged-in user

QA4SM v4.1.2 - Release notes 2026-09-03
======================================================
# Updates
1. Add CCI_v10 dataset

QA4SM v4.1.1 - Release notes 2026-08-07
======================================================
# Updates
1. Add c3S_v2026 dataset

QA4SM v4.1.0 - Release notes 2026-08-04
======================================================
# Updates
1. Update Angular and PrimeNG to 21.0
2. Update Django to 5.2.16 LTS
3. Fixed file upload drag and drop

QA4SM v4.0.2 - Release notes 2026-05-28
======================================================
# Updates
1. Update ISMN dataset
2. Update File Upload page
3. Update Help section

QA4SM v4.0.1 - Release notes 2026-05-19
======================================================
# Updates
1. Update ISMN dataset
2. Update User Manual

QA4SM v4.0.0 - Release notes 2026-05-04
======================================================
# Updates
1. Add spatial validation feature
2. Add interactive maps to result page

QA4SM v3.6.1 - Release notes 2026-03-12
======================================================
# Updates
1. Add ESA CCI SUBDAILY dataset.

# Fixes
1. Change original_file_size to bigint.

QA4SM v3.6.0 - Release notes 2026-02-26
======================================================
# Updates
1. Updated the QA4SM Published Validations page.
2. Updated the My Validations page: added filtering and pagination, and restyled the page.
3. Added display_name field to variables.
4. Removed redundant file duplication during user file uploads.

QA4SM v3.5.0 - Release notes 2026-01-26
======================================================
# Fixes
1. Update Home and Validate Page Frontend.
2. BugFix Pinned Validations.
3. BugFix Statistics in Tables.
4. Add ESA CCI MODELFREE dataset.

QA4SM v3.4.1 - Release notes 2026-01-15
======================================================
# Fixes
1. Fixed broken URLs in automated email and within NetCDF file.
2. Update requirements.txt and AngularCore.
3. Removed outdated FileUpload guidance.

QA4SM v3.4.0 - Release notes 2025-12-05
======================================================
# Updates
1. Added Dataset ESA CCI SM combined medium resolution.
2. Improved test performance by adding conftest.py to reduce execution time.

# Fixes
1. Fixed anomaly calculation bug.
2. Updated map to include all ISMN stations.
3. Fixed ISMN legend display issue on the map in dark mode.
4. Fixed threshold-filter label visualization issue.


QA4SM v3.3.0 - Release notes 2025-11-17
======================================================
# Updates
1. Added support for ESA CCI SM GAPFILLED v09.2.
2. Upgraded the frontend framework: Angular and PrimeNG updated to v20, improving performance and long-term compatibility.

# Fixes
1. The validation name field is now correctly limited to 80 characters. A clear user notification and input constraint have been introduced to prevent errors.

# New features
1. A fully redesigned plots interface has been introduced:
Improved visualization clarity
Enhanced color schemes and layout consistency
More intuitive user experience for exploring validation results


QA4SM v3.2.2 - Release notes 2025-09-29
======================================================
# Updates
1. New ASCAT version H121
2. User manual model discarded and PDF added to the repository instead

# Fixes
1. Comparison module re-introduced

# New features
1. Additional format check with improved feedback for user uploads
2. Improved documentation for upload and advanced plotting
3. Basic public API with documentation to use the service via CLI
4. Added is_scattered_data to the validator dataset model

QA4SM v3.2.1 - Release notes 2025-07-28
======================================================
# Updates
New dataset versions: 
ISMN: Version 20250617, Extended time period, additional sensors
ESA_CCI_active_passive_combined: Version 9.2, time until 2024-12-31
ESA_CCI_RZSM: New rootzone soilmoisture product, time until 2024-12-31, 
	different rootzone soiltmoisture layers: 0-10 cm, 10-40 cm, 40 cm - 1m + weighted average over 1 meter
ERA5, ERA5_LAND: New layers swvl1-4, stl1-4, 
GLDAS: time extension to 2024-12-31

QA4SM v3.2.0 - Release notes 2025-06-19
======================================================
# Updates
1. Added new dataset versions ( ESA_CCI_SM_(active, passive, combinded) V9.2 and ESA_CCI_RZSM V9.2)

QA4SM v3.1.0.1 - Release notes 2025-05-13
=======================================================
# Fixes
1. Missing filters added

QA4SM v3.1.0 - Release notes 2025-05-12
=======================================================
# Updates
1. Automatic account verification via email
2. Handling of validation config reloading with outdated datasets
3. Outdated dataset versions removed
4. SMAP3 data v9 added 
5. Variable now stored in version model, not dataset model
6. 'Deleted validation' model added, stores metadata on removed validations
7. User data can be used as spatial reference

QA4SM v3.0.4 - Release notes 2025-03-24
=======================================================
# Updates
1. Default permanent validation removal retrieved

# New features
1. Validation filtering added

QA4SM v3.0.3 - Release notes 2025-03-18
=======================================================
# Updates
1. Non-permanent validation removal updated

QA4SM v3.0.2 - Release notes 2025-03-12
=======================================================
# Updates
1. Pytesmo version updated

QA4SM v3.0.1.2 - Release notes 2025-03.09
=======================================================
# Updates
1. Docker settings updated

QA4SM v3.0.1.1 - Release notes 2025-03.03
=======================================================
# Updates
1. Docker settings updated

QA4SM v3.0.1 - Release notes 2025-02-27
=======================================================
# Updates
1. Docker settings updated

QA4SM v3.0.0 - Release notes 2025-02-23
=======================================================

# Updates
1. Python updated to 3.12
2. PostgreSQL updated to version 17

# New features
1. Log in via modal window


