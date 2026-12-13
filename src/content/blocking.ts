import type { ExtensionSettings, PageSection } from '../shared/settings'
import { getCurrentActiveSections } from './routes'
import {
  ALL_SECTIONS,
  HIDDEN_ATTR_BY_SECTION,
  SECTION_TARGETS,
} from './selectors'

// Hiding is tracked with a per-section managed attribute so restore only ever
// touches elements this extension hid. The attribute's value is the element's
// own inline `display` from before it was hidden, usually empty, so restore
// puts back what LinkedIn set rather than deleting it. An element LinkedIn
// itself set to `display: none` is skipped rather than adopted, which keeps the
// toggle from revealing things the page meant to keep hidden.
const hideElement = (element: HTMLElement, hiddenAttr: string) => {
  if (element.hasAttribute(hiddenAttr)) {
    return
  }

  if (element.style.display === 'none') {
    return
  }

  element.setAttribute(hiddenAttr, element.style.display)
  element.style.display = 'none'
}

// Sections that may have marked elements in the document. Every pass restores
// the sections that are off or that the route does not claim, and most of them
// never blocked anything on this page, so a section not in this set skips its
// document-wide query. The set may over-report, never under-report. It starts
// full, because a page can carry marks from a script instance that has since
// been replaced. A section joins it whenever it blocks and leaves it only after
// a query has restored everything it marked.
const sectionsWithMarks = new Set<PageSection>(ALL_SECTIONS)

const hideTargets = (section: PageSection) => {
  const hiddenAttr = HIDDEN_ATTR_BY_SECTION[section]
  sectionsWithMarks.add(section)

  SECTION_TARGETS[section].forEach(target => {
    const selector = typeof target === 'string' ? target : target.selector

    document.querySelectorAll<HTMLElement>(selector).forEach(element => {
      if (typeof target !== 'string' && target.matches?.(element) === false) {
        return
      }

      hideElement(element, hiddenAttr)
    })
  })
}

const restoreSection = (section: PageSection) => {
  const hiddenAttr = HIDDEN_ATTR_BY_SECTION[section]

  document.querySelectorAll<HTMLElement>(`[${hiddenAttr}]`).forEach(element => {
    element.style.display = element.getAttribute(hiddenAttr) ?? ''
    element.removeAttribute(hiddenAttr)
  })

  sectionsWithMarks.delete(section)
}

const showSection = (section: PageSection) => {
  if (sectionsWithMarks.has(section)) {
    restoreSection(section)
  }
}

// Teardown queries every section regardless of the set: failing to restore is
// the one failure that leaves LinkedIn broken for the user.
export const clearAllBlocking = () => {
  ALL_SECTIONS.forEach(restoreSection)
}

export const applySettings = (settings: ExtensionSettings) => {
  const activeSections = new Set(getCurrentActiveSections())

  ALL_SECTIONS.forEach(section => {
    if (!activeSections.has(section) || !settings[section]) {
      showSection(section)
      return
    }

    hideTargets(section)
  })
}
