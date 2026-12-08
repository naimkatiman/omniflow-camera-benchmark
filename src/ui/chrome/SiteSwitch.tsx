import { useEffect, type ReactNode } from 'react'

// The switcher is a custom element shared, byte for byte, with the other OmniFlow pages (public/shell/).
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'omniflow-switch': { current: string; class?: string }
    }
  }
}

const SRC = `${import.meta.env.BASE_URL}shell/omniflow-switch.js`

/**
 * The way to the other five OmniFlow pages: the same six tiles every page carries. The element's script is
 * loaded as a file, not bundled, so the copy this page runs is the copy scripts/sites-check.mjs compares.
 */
export function SiteSwitch({ floating = false }: { floating?: boolean }): ReactNode {
  useEffect(() => {
    if (customElements.get('omniflow-switch') || document.querySelector(`script[src="${SRC}"]`)) return
    const script = document.createElement('script')
    script.type = 'module'
    script.src = SRC
    document.head.append(script)
  }, [])
  return <omniflow-switch current="twin" class={floating ? 'of-siteswitch of-siteswitch--floating' : 'of-siteswitch'} />
}
