import { describe, expect, it } from 'vitest'
import { prefixLocation, route } from './route'

describe('edge route: one address for every OmniFlow page', () => {
  it('leaves the twin, the analysis and the concourse pages to the static files', () => {
    for (const path of ['/', '/assets/index-abc.js', '/analysis/', '/concourse/', '/concourse/console', '/shell/omniflow.css', '/trialling', '/apiary']) {
      expect(route(path)).toEqual({ to: 'assets' })
    }
  })

  it('sends /trial without its slash to the folder, so relative files resolve', () => {
    expect(route('/trial')).toEqual({ to: 'redirect', location: '/trial/' })
  })

  it('hands everything under /trial/ to the trial service with the prefix taken off', () => {
    expect(route('/trial/')).toEqual({ to: 'uplink', path: '/' })
    expect(route('/trial/live.js')).toEqual({ to: 'uplink', path: '/live.js' })
    expect(route('/trial/vendor/three.module.js')).toEqual({ to: 'uplink', path: '/vendor/three.module.js' })
    expect(route('/trial/api/sessions/abc/samples')).toEqual({ to: 'uplink', path: '/api/sessions/abc/samples' })
  })

  it('hands the trial page’s own API calls to the trial service unchanged', () => {
    expect(route('/api/sessions')).toEqual({ to: 'uplink', path: '/api/sessions' })
    expect(route('/api/sessions/abc/join')).toEqual({ to: 'uplink', path: '/api/sessions/abc/join' })
  })
})

describe('edge route: redirects coming back from the trial service', () => {
  it('puts the prefix back on a path the service redirects to', () => {
    expect(prefixLocation('/', 'https://omniflow.example')).toBe('/trial/')
    expect(prefixLocation('/?s=abc', 'https://omniflow.example')).toBe('/trial/?s=abc')
    expect(prefixLocation('https://omniflow.example/index', 'https://omniflow.example')).toBe('https://omniflow.example/trial/index')
  })

  it('leaves the API and other sites alone', () => {
    expect(prefixLocation('/api/sessions/abc', 'https://omniflow.example')).toBe('/api/sessions/abc')
    expect(prefixLocation('https://elsewhere.example/x', 'https://omniflow.example')).toBe('https://elsewhere.example/x')
    expect(prefixLocation('next', 'https://omniflow.example')).toBe('next')
  })
})
