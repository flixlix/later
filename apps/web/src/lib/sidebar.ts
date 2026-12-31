import { useSyncExternalStore } from "react";

const STORAGE_KEY = "sidebar";
const ATTRIBUTE = "data-sidebar";
const COLLAPSED = "collapsed";

export const SIDEBAR_INIT_SCRIPT = `(function(){try{if(localStorage.getItem('${STORAGE_KEY}')==='${COLLAPSED}')document.documentElement.setAttribute('${ATTRIBUTE}','${COLLAPSED}');}catch(e){}})();`;

const isCollapsed = () => document.documentElement.getAttribute(ATTRIBUTE) === COLLAPSED;

export function toggleSidebar() {
  const state = isCollapsed() ? "expanded" : COLLAPSED;
  document.documentElement.setAttribute(ATTRIBUTE, state);
  try {
    window.localStorage.setItem(STORAGE_KEY, state);
  } catch (error) {
    console.warn(`The sidebar stays ${state} only until reload: it can't be stored.`, error);
  }
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: [ATTRIBUTE] });
  return () => observer.disconnect();
}

export const useSidebarCollapsed = () => useSyncExternalStore(subscribe, isCollapsed, () => false);
