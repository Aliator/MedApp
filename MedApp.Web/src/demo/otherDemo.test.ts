import {fullDemoUrl, lightDemoUrl} from './otherDemo';

describe('otherDemo', () => {
  it('finds the full demo in the light demo’s full/ folder', () => {
    expect(fullDemoUrl('/MedApp/')).toBe('/MedApp/full/');
    expect(fullDemoUrl('/MedApp')).toBe('/MedApp/full/');
    expect(fullDemoUrl('/')).toBe('/full/');
  });

  it('finds the light demo one folder up from the full demo', () => {
    expect(lightDemoUrl('/MedApp/full/')).toBe('/MedApp/');
    expect(lightDemoUrl('/MedApp/full')).toBe('/MedApp/');
    expect(lightDemoUrl('/full/')).toBe('/');
  });

  it('stays at the base when it isn’t a full/ folder', () => {
    expect(lightDemoUrl('/MedApp/')).toBe('/MedApp/');
    expect(lightDemoUrl('/')).toBe('/');
    expect(lightDemoUrl('/MedApp/fullness/')).toBe('/MedApp/fullness/');
  });

  it('uses this build’s base by default', () => {
    expect(fullDemoUrl()).toBe(`${import.meta.env.BASE_URL}full/`);
    expect(lightDemoUrl()).toBe(import.meta.env.BASE_URL);
  });
});
