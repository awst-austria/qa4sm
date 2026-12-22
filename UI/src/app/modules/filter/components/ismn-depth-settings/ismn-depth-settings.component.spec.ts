import {ComponentFixture, TestBed} from '@angular/core/testing';
import {BehaviorSubject} from 'rxjs';
import {providePrimeNG} from 'primeng/config';

import {FilterModule} from '../../filter.module';
import {FilterModel} from '../basic-filter/filter-model';
import {FilterDto} from '../../../core/services/filter/filter.dto';
import {IsmnDepthSettingsComponent} from './ismn-depth-settings.component';

function filterModel(parameters: string): FilterModel {
  const dto = new FilterDto(0, '', '', '', true, '', parameters, '', '', false, false);
  return new FilterModel(dto, false, false, new BehaviorSubject<string>(parameters));
}

describe('IsmnDepthSettingsComponent', () => {
  let fixture: ComponentFixture<IsmnDepthSettingsComponent>;
  let component: IsmnDepthSettingsComponent;
  let tolerances: FilterModel;

  async function setUp(depthParameters: string, toleranceParameters = '0.10,0.10'): Promise<void> {
    tolerances = filterModel(toleranceParameters);
    fixture = TestBed.createComponent(IsmnDepthSettingsComponent);
    component = fixture.componentInstance;
    component.depthFilterModel$ = new BehaviorSubject(filterModel(depthParameters));
    component.tolerancesFilterModel$ = new BehaviorSubject(tolerances);
    await render();
  }

  // The tests change state by calling the component directly, not through
  // an event, which is what would otherwise mark the view for checking. And
  // ngModel hands values to the widgets asynchronously, so let that settle
  // (along with the 400 ms commit debounce) before looking at the inputs.
  async function render(): Promise<void> {
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
  }

  async function mergeOn(): Promise<void> {
    component.toggleMergeStations(true);
    await render();
  }

  function field(id: string): HTMLInputElement {
    return fixture.nativeElement.querySelector(`#${id}`);
  }

  // press and release one of the widget's own spinner buttons
  async function spin(id: string, direction: 'up' | 'down'): Promise<void> {
    const widget = field(id).closest('p-inputnumber');
    const button = widget.querySelector(direction === 'up'
      ? '.p-inputnumber-increment-button' : '.p-inputnumber-decrement-button');
    button.dispatchEvent(new MouseEvent('mousedown', {button: 0, bubbles: true}));
    button.dispatchEvent(new MouseEvent('mouseup', {button: 0, bubbles: true}));
    await render();
  }

  function warnings(): string {
    return Array.from(fixture.nativeElement.querySelectorAll('.depth-warning'))
      .map((el: Element) => el.textContent.trim().replace(/\s+/g, ' '))
      .join(' | ');
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FilterModule],
      providers: [providePrimeNG()],
    }).compileComponents();
  });

  // spinner steps add in floating point, so compare in whole centimetres
  const cm = (metres: number) => Math.round(metres * 100);

  it('starts from the recommended 25 % / 50 % split when merging is switched on', async () => {
    await setUp('0.10,0.20');
    await mergeOn();

    expect(component.topTolerance).toBe(0.03);
    expect(component.bottomTolerance).toBe(0.05);
    expect(tolerances.parameters$.value).toBe('0.03,0.05');
    expect(component.topBandLabel()).toBe('0.07–0.13 m');
    expect(component.bottomBandLabel()).toBe('0.15–0.25 m');
    expect(field('ismn_top_tolerance').value).toBe('0.03 m');
    expect(field('ismn_bottom_tolerance').value).toBe('0.05 m');
    expect(warnings()).toBe('');
  });

  it('rounds the recommended split to the centimetre, halves up', async () => {
    const cases: Array<[string, number, number]> = [
      // depth range, top, bottom
      ['0.00,0.15', 0.04, 0.08],   // 3.75 and 7.5 cm
      ['0.03,0.08', 0.01, 0.03],   // 1.25 and 2.5 cm
      ['0.00,0.01', 0, 0.01],      // 0.25 and 0.5 cm
      ['0.00,0.30', 0.08, 0.15],   // 7.5 and 15 cm
    ];
    for (const [range, top, bottom] of cases) {
      await setUp(range);
      await mergeOn();
      expect([component.topTolerance, component.bottomTolerance])
        .withContext(range).toEqual([top, bottom]);
      expect(component.bandsOverlap()).withContext(range).toBeFalse();
    }
  });

  it('keeps the top band from reaching above the surface', async () => {
    await setUp('0.00,0.10');
    await mergeOn();
    expect(component.topBandLabel()).toBe('0–0.03 m');
    expect(component.bottomBandLabel()).toBe('0.05–0.15 m');
  });

  it('holds a spinner at the limit and warns instead of overlapping', async () => {
    await setUp('0.10,0.20');
    await mergeOn();

    // 0.03 + 0.05 leaves 0.02 m for the bottom tolerance to grow into
    await spin('ismn_bottom_tolerance', 'up');
    await spin('ismn_bottom_tolerance', 'up');
    expect(cm(component.bottomTolerance)).toBe(7);
    expect(warnings()).toBe('');

    await spin('ismn_bottom_tolerance', 'up');
    expect(cm(component.bottomTolerance)).toBe(7);
    expect(field('ismn_bottom_tolerance').value).toBe('0.07 m');
    expect(warnings()).toContain('Bottom tolerance can be at most 0.07 m');

    await spin('ismn_top_tolerance', 'up');
    expect(cm(component.topTolerance)).toBe(3);
    expect(field('ismn_top_tolerance').value).toBe('0.03 m');
    expect(warnings()).toContain('Top tolerance can be at most 0.03 m');

    component.onTolerancesBlur();
    expect(tolerances.parameters$.value).toBe('0.03,0.07');
  });

  it('gives one tolerance the room the other one frees', async () => {
    await setUp('0.10,0.20');
    await mergeOn();

    await spin('ismn_top_tolerance', 'down');
    expect(cm(component.topTolerance)).toBe(2);
    expect(warnings()).toBe('');

    for (let i = 0; i < 3; i++) {
      await spin('ismn_bottom_tolerance', 'up');
    }
    expect(cm(component.bottomTolerance)).toBe(8);
    expect(warnings()).toBe('');

    await spin('ismn_bottom_tolerance', 'up');
    expect(cm(component.bottomTolerance)).toBe(8);
    expect(field('ismn_bottom_tolerance').value).toBe('0.08 m');
    expect(warnings()).toContain('Bottom tolerance can be at most 0.08 m');

    component.onTolerancesBlur();
    expect(tolerances.parameters$.value).toBe('0.02,0.08');
    expect(component.topBandLabel()).toBe('0.08–0.12 m');
    expect(component.bottomBandLabel()).toBe('0.12–0.28 m');
  });

  it('holds a typed value at the limit', async () => {
    await setUp('0.10,0.20');
    await mergeOn();

    component.onTopToleranceEdited(0.3);
    await render();
    expect(component.topTolerance).toBe(0.05);
    expect(field('ismn_top_tolerance').value).toBe('0.05 m');
    expect(warnings()).toContain('Top tolerance can be at most 0.05 m');

    component.onTopToleranceEdited(0.03);
    await render();
    expect(component.topTolerance).toBe(0.03);
    expect(warnings()).toBe('');
  });

  it('shrinks both tolerances in proportion when the range narrows', async () => {
    await setUp('0.10,0.20');
    await mergeOn();
    component.onTopToleranceEdited(0.02);
    component.onBottomToleranceEdited(0.08);

    component.depthTo = 0.18;
    component.onDepthEdited();
    component.onDepthBlur();
    await render();

    // 0.02 and 0.08 scaled by 0.08 / 0.10, each rounded down
    expect(component.topTolerance).toBe(0.01);
    expect(component.bottomTolerance).toBe(0.06);
    expect(tolerances.parameters$.value).toBe('0.01,0.06');
    expect(field('ismn_bottom_tolerance').value).toBe('0.06 m');
    expect(warnings()).toContain('too narrow');
    // cut down in proportion, not to the recommendation, so still custom
    expect(component.tolerancesFollow).toBeFalse();
  });

  async function editDepth(from: number, to: number): Promise<void> {
    component.depthFrom = from;
    component.depthTo = to;
    component.onDepthEdited();
    component.onDepthBlur();
    await render();
  }

  it('leaves the tolerances alone while the range is empty or inverted', async () => {
    await setUp('0.10,0.20');
    await mergeOn();

    await editDepth(0.1, 0.1);
    expect(component.topTolerance).toBe(0.03);
    expect(component.bottomTolerance).toBe(0.05);
    expect(warnings()).toContain('bands overlap');

    await editDepth(0.1, 0.05);
    expect(component.topTolerance).toBe(0.03);
    expect(component.bottomTolerance).toBe(0.05);
    expect(warnings()).toContain('inverted');
    expect(warnings()).not.toContain('bands overlap');

    // and they follow on from there once it is a range again
    await editDepth(0.1, 0.4);
    expect(tolerances.parameters$.value).toBe('0.08,0.15');
  });

  function suggestionCard(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.depth-suggestion');
  }

  function suggestionText(): string {
    return suggestionCard().textContent.trim().replace(/\s+/g, ' ');
  }

  function useRecommendedButton(): HTMLButtonElement | null {
    return suggestionCard().querySelector('button');
  }

  it('says the tolerances follow the depth while merging is on', async () => {
    await setUp('0.00,0.10');
    expect(suggestionCard()).toBeNull();

    await mergeOn();
    expect(component.tolerancesFollow).toBeTrue();
    expect(suggestionText()).toBe(
      'Tolerances follow the depth span: top 25 % (0.03 m), bottom 50 % (0.05 m).');
    expect(suggestionCard().querySelector('.pi-question-circle')).not.toBeNull();
    expect(useRecommendedButton()).toBeNull();

    component.toggleMergeStations(false);
    await render();
    expect(suggestionCard()).toBeNull();
  });

  it('moves following tolerances with the depth at every step, committing them once', async () => {
    await setUp('0.00,0.10');
    await mergeOn();
    const emitted: string[] = [];
    component.tolerancesSelectionChanged.subscribe(v => emitted.push(v));

    // straight away, before the depth has settled and been committed
    component.depthTo = 0.2;
    component.onDepthEdited();
    expect(component.topTolerance).toBe(0.05);
    expect(component.bottomTolerance).toBe(0.1);
    expect(tolerances.parameters$.value).toBe('0.03,0.05');

    component.onDepthBlur();
    await render();
    expect(tolerances.parameters$.value).toBe('0.05,0.1');
    expect(field('ismn_top_tolerance').value).toBe('0.05 m');
    expect(field('ismn_bottom_tolerance').value).toBe('0.1 m');
    expect(suggestionText()).toContain('follow the depth span: top 25 % (0.05 m), bottom 50 % (0.1 m)');

    // the same depth committed again (another blur) leaves them be
    component.onDepthBlur();
    await render();
    expect(emitted).toEqual(['0.05;0.1']);
  });

  it('keeps custom tolerances through depth changes and offers the recommendation back',
    async () => {
      await setUp('0.00,0.10');
      await mergeOn();

      await spin('ismn_top_tolerance', 'down');
      expect(component.tolerancesFollow).toBeFalse();
      expect(suggestionText()).toContain(
        'Custom tolerances. Recommended: top 25 % (0.03 m), bottom 50 % (0.05 m) of the depth span.');
      expect(useRecommendedButton().textContent.trim()).toBe('Use recommended');
      expect(warnings()).toBe('');

      await editDepth(0, 0.3);
      expect(cm(component.topTolerance)).toBe(2);
      expect(component.bottomTolerance).toBe(0.05);
      expect(suggestionText()).toContain('Recommended: top 25 % (0.08 m), bottom 50 % (0.15 m)');

      useRecommendedButton().click();
      await render();
      expect(tolerances.parameters$.value).toBe('0.08,0.15');
      expect(field('ismn_top_tolerance').value).toBe('0.08 m');
      expect(field('ismn_bottom_tolerance').value).toBe('0.15 m');
      expect(suggestionText()).toContain('Tolerances follow the depth span');
      expect(useRecommendedButton()).toBeNull();

      // and following again from here
      await editDepth(0, 0.2);
      expect(tolerances.parameters$.value).toBe('0.05,0.1');
    });

  it('follows again once a tolerance is edited back to the recommendation', async () => {
    await setUp('0.00,0.10');
    await mergeOn();

    component.onTopToleranceEdited(0.02);
    expect(component.tolerancesFollow).toBeFalse();
    component.onTopToleranceEdited(0.03);
    expect(component.tolerancesFollow).toBeTrue();

    await editDepth(0, 0.2);
    expect(component.topTolerance).toBe(0.05);
    expect(component.bottomTolerance).toBe(0.1);
  });

  it('judges a reloaded validation by the tolerances it holds', async () => {
    await setUp('0.00,0.20', '0.05,0.10');
    tolerances.enabled = true;
    await render();
    expect(suggestionText()).toContain('Tolerances follow the depth span');

    await setUp('0.00,0.20', '0.02,0.02');
    tolerances.enabled = true;
    await render();
    expect(suggestionText()).toContain('Custom tolerances');
    await editDepth(0, 0.3);
    expect(component.topTolerance).toBe(0.02);
    expect(component.bottomTolerance).toBe(0.02);
  });

  it('flags overlapping bands that a saved validation brings back', async () => {
    // the old default: 0.1 m each on a 0-0.1 m range
    await setUp('0.00,0.10', '0.10,0.10');
    tolerances.enabled = true;
    await render();
    expect(component.bandsOverlap()).toBeTrue();
    expect(warnings()).toContain('bands overlap');

    // the bottom band already takes the whole range, so the top tolerance
    // comes straight down to the only value that fits
    await spin('ismn_top_tolerance', 'down');
    expect(component.topTolerance).toBe(0);
    expect(component.bandsOverlap()).toBeFalse();
    expect(warnings()).not.toContain('bands overlap');
  });

  it('opens the band diagram from the band sentence', async () => {
    await setUp('0.00,0.10');
    await mergeOn();
    // the dialog is appended to the body, so look there rather than in the fixture
    const diagram = () => document.body.querySelector<HTMLImageElement>('img.band-diagram');
    expect(diagram()).toBeNull();

    const trigger = fixture.nativeElement.querySelector('.depth-note .band-diagram-trigger');
    trigger.click();
    await render();
    expect(diagram()).not.toBeNull();
    expect(diagram().getAttribute('src')).toBe('assets/ismn_tolerance.png');

    component.bandDiagramVisible = false;
    await render();
  });
});
