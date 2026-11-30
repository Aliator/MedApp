import {refreshApp} from './refreshApp';

/** A stand-in for Cache Storage, holding caches by name. */
function fakeCaches(...names: string[]) {
  const held = new Set(names);
  return {held, keys: vi.fn(async () => [...held]), delete: vi.fn(async (name: string) => held.delete(name))};
}

describe('refreshApp', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("clears the light demo's own storage, database and caches, keeps everyone else's, and reloads", async () => {
    localStorage.setItem('medapp.colorMode', 'dark');
    localStorage.setItem('medappLightDemo.coach', '{}');
    localStorage.setItem('medappFullDemo.coach', '{}');
    // Another Pages site on the same origin (GitHub Pages shares it between an account's sites).
    localStorage.setItem('another-site.theme', 'dark');
    sessionStorage.setItem('medapp.halfView', '/calendar');
    sessionStorage.setItem('medappLightDemo.coachPlace', '{}');
    sessionStorage.setItem('medappFullDemo.user', 'admin');
    sessionStorage.setItem('another-site.draft', 'kept');
    const caches = fakeCaches('medapp-light-demo-pages', 'medapp-full-demo-runtime', 'another-site-v1');
    vi.stubGlobal('caches', caches);
    const reload = vi.fn();
    vi.stubGlobal('location', {...window.location, href: 'http://localhost/MedApp/login', reload});
    const fetch = vi.fn().mockResolvedValue(new Response(''));
    vi.stubGlobal('fetch', fetch);
    const deleted: string[] = [];
    vi.stubGlobal('indexedDB', {
      deleteDatabase: (name: string) => {
        deleted.push(name);
        const request: {onsuccess?: () => void} = {};
        setTimeout(() => request.onsuccess?.(), 0);
        return request;
      },
    });

    await refreshApp();

    expect(localStorage.getItem('medapp.colorMode')).toBeNull();
    expect(localStorage.getItem('medappLightDemo.coach')).toBeNull();
    expect(sessionStorage.getItem('medapp.halfView')).toBeNull();
    expect(sessionStorage.getItem('medappLightDemo.coachPlace')).toBeNull();
    expect(deleted).toEqual(['medapp-light-demo']);
    // The full demo's and another site's stay.
    expect([...caches.held]).toEqual(['medapp-full-demo-runtime', 'another-site-v1']);
    expect(localStorage.getItem('medappFullDemo.coach')).toBe('{}');
    expect(localStorage.getItem('another-site.theme')).toBe('dark');
    expect(sessionStorage.getItem('medappFullDemo.user')).toBe('admin');
    expect(sessionStorage.getItem('another-site.draft')).toBe('kept');
    expect(fetch).toHaveBeenCalledWith('http://localhost/MedApp/login', {cache: 'reload'});
    expect(reload).toHaveBeenCalled();
  });
});
