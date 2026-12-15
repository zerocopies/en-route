import { before, after, afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });

const globalAny = globalThis as Record<string, unknown>;
globalAny.window = dom.window;
globalAny.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', {
  value: dom.window.navigator,
  configurable: true,
  writable: true,
});
globalAny.HTMLElement = dom.window.HTMLElement;
globalAny.HTMLInputElement = dom.window.HTMLInputElement;
globalAny.Element = dom.window.Element;
globalAny.Node = dom.window.Node;
globalAny.Event = dom.window.Event;
globalAny.KeyboardEvent = dom.window.KeyboardEvent;
globalAny.MouseEvent = dom.window.MouseEvent;
globalAny.CustomEvent = dom.window.CustomEvent;
globalAny.getComputedStyle = dom.window.getComputedStyle;
globalAny.requestAnimationFrame = (cb: (time: number) => void) => setTimeout(() => cb(0), 0);
globalAny.cancelAnimationFrame = (id: number) => clearTimeout(id);
globalAny.IS_REACT_ACT_ENVIRONMENT = true;

type RTL = typeof import('@testing-library/react');

let rtl: RTL;
let TriStateControl: (typeof import('../components/TriStateControl'))['default'];

describe('TriStateControl — driver taps register', () => {
  before(async () => {
    rtl = await import('@testing-library/react');
    ({ default: TriStateControl } = await import('../components/TriStateControl'));
  });

  afterEach(() => {
    rtl?.cleanup();
  });

  after(() => {
    delete globalAny.window;
    delete globalAny.document;
  });

  function mount(props: {
    item?: import('../lib/types').InspectionItem;
    onStatus: (status: string) => void;
    onPatch: (patch: Record<string, unknown>) => void;
  }): void {
    rtl.render(
      <TriStateControl label="Service brakes" item={props.item} onStatus={props.onStatus} onPatch={props.onPatch} />,
    );
  }

  it('tapping OK fires the OK status', () => {
    const calls: string[] = [];
    mount({ onStatus: (s) => calls.push(s), onPatch: () => undefined });
    const okButton = rtl.screen.getByRole('button', { name: 'OK' });
    rtl.fireEvent.click(okButton);
    assert.deepEqual(calls, ['ok']);
  });

  it('tapping Defect fires the defect status', () => {
    const calls: string[] = [];
    mount({ onStatus: (s) => calls.push(s), onPatch: () => undefined });
    rtl.fireEvent.click(rtl.screen.getByRole('button', { name: 'Defect' }));
    assert.deepEqual(calls, ['defect']);
  });

  it('tapping N/A fires the na status', () => {
    const calls: string[] = [];
    mount({ onStatus: (s) => calls.push(s), onPatch: () => undefined });
    rtl.fireEvent.click(rtl.screen.getByRole('button', { name: 'N/A' }));
    assert.deepEqual(calls, ['na']);
  });

  it('a selected status is visually marked as active', () => {
    mount({
      item: { itemId: 'brakes-service', status: 'defect', note: 'Leaking' },
      onStatus: () => undefined,
      onPatch: () => undefined,
    });
    const defectButton = rtl.screen.getByRole('button', { name: 'Defect' });
    assert.equal(defectButton.className, 'on-defect');
  });

  it('selecting Defect reveals the note and severity inputs', () => {
    mount({
      item: { itemId: 'brakes-service', status: 'defect' },
      onStatus: () => undefined,
      onPatch: () => undefined,
    });
    assert.ok(rtl.screen.getByPlaceholderText('Describe the deficiency'));
    assert.ok(rtl.screen.getByRole('button', { name: 'Minor' }));
    assert.ok(rtl.screen.getByRole('button', { name: 'Serious' }));
  });

  it('typing a defect note fires a patch with the text', () => {
    const calls: Record<string, unknown>[] = [];
    mount({
      item: { itemId: 'brakes-service', status: 'defect' },
      onStatus: () => undefined,
      onPatch: (patch) => calls.push(patch),
    });
    const input = rtl.screen.getByPlaceholderText('Describe the deficiency');
    rtl.fireEvent.change(input, { target: { value: 'Left chamber leaking air' } });
    assert.deepEqual(calls, [{ note: 'Left chamber leaking air' }]);
  });

  it('tapping Serious fires a serious severity patch', () => {
    const calls: Record<string, unknown>[] = [];
    mount({
      item: { itemId: 'brakes-service', status: 'defect' },
      onStatus: () => undefined,
      onPatch: (patch) => calls.push(patch),
    });
    rtl.fireEvent.click(rtl.screen.getByRole('button', { name: 'Serious' }));
    assert.deepEqual(calls, [{ severity: 'serious' }]);
  });
});
