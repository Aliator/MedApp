import {FULL_DEMO_VERSION, fakeBackend} from '../test/fullDemo';
import {backendBase, backendModule, publishedVersion, runtimeSize, setBackendModuleForTests} from './backend';

// What `backend.js` (MedApp.Browser's, beside the app) would be: the runtime itself can't run here.
const loaded = vi.hoisted(() => ({count: 0}));
vi.mock('/backend.js', () => {
  loaded.count++;
  return {startBackend: vi.fn(), fetchApi: vi.fn(), flush: vi.fn(), forgetSavedDatabase: vi.fn(), isStandIn: true};
});

describe('the full demo’s backend', () => {
  afterEach(() => setBackendModuleForTests(null));

  it('loads backend.js from beside the app, once', async () => {
    setBackendModuleForTests(null);
    expect(backendBase()).toBe(import.meta.env.BASE_URL);

    const first = backendModule();
    expect(backendModule()).toBe(first);
    expect(await first).toMatchObject({isStandIn: true});
    expect(loaded.count).toBe(1);
  });

  it('takes a stand-in from tests', async () => {
    const module = fakeBackend();
    expect(await backendModule()).toBe(module);
  });

  it('reads the published database’s version afresh, or null when it can’t', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(FULL_DEMO_VERSION)));
    vi.stubGlobal('fetch', fetch);
    expect(await publishedVersion()).toEqual(FULL_DEMO_VERSION);
    expect(fetch).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}db-version.json`, {cache: 'no-cache'});

    fetch.mockResolvedValue(new Response(JSON.stringify(FULL_DEMO_VERSION), {status: 404}));
    expect(await publishedVersion()).toBeNull();
    fetch.mockRejectedValue(new TypeError('offline'));
    expect(await publishedVersion()).toBeNull();
  });

  it('reads the runtime’s size, or null when it can’t', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({bytes: 40, compressedBytes: 16})));
    vi.stubGlobal('fetch', fetch);
    expect(await runtimeSize()).toEqual({bytes: 40, compressedBytes: 16});
    expect(fetch).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}runtime-size.json`);

    fetch.mockResolvedValue(new Response(JSON.stringify({bytes: 40, compressedBytes: 16}), {status: 404}));
    expect(await runtimeSize()).toBeNull();
    fetch.mockRejectedValue(new TypeError('offline'));
    expect(await runtimeSize()).toBeNull();
  });
});
