import { mountBlocky } from './blocky.js';
import { attachDemo } from './studioDemo';
import {prepareEdition} from './studioEditions';
import editionStyles from './studioEditions.css?inline';
import React, { useLayoutEffect, useRef } from 'react';
import type { SubAppId } from '../../types/excalidraw';
import page from '../../../calque-studio/index.html?raw';
import styles from '../../../calque-studio/styles.css?inline';
import symbols from '../../../calque-studio/symbols.css?inline';
import '../../../calque-studio/motion.js';

declare global {
  interface Window {
    mountCalqueLanding: (root: ShadowRoot, asset: (name: string) => string) => () => void;
  }
}

const files = import.meta.glob<string>('../../../calque-studio/assets/*.{jpg,webp}', {
  eager: true, query: '?url', import: 'default',
});
const asset = (name: string) => files['../../../calque-studio/' + name];
const studioIds: Record<string, SubAppId> = {
  trace: 'sketch', huddle: 'workshop', schema: 'architect', frame: 'frame',
  plan: 'plan', flow: 'flow', atlas: 'atlas', deck: 'deck',
};

interface Props {
  studio?: SubAppId;
  onLaunch: (app: SubAppId) => void;
  onWorkspace: () => void;
}

// Share the standalone artwork and choreography while keeping marketing styles out of editors.
export function CinematicLanding(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const actions = useRef(props);
  actions.current = props;

  useLayoutEffect(() => {
    const node = host.current!;
    const root = node.shadowRoot ?? node.attachShadow({ mode: 'open' });
    const fonts = document.createElement('style');
    fonts.textContent = styles.match(/@font-face\s*\{[^}]+\}/g)?.join('\n') ?? '';
    document.head.append(fonts);
    const theme = (symbols + styles + editionStyles).replaceAll(':root', ':host').replace(/\bbody\b/g, '.page');
    const content = page.split(/<body[^>]*>/)[1].split('</body>')[0]
      .replace(/src="(assets\/[^"]+)"/g, (_, name) => 'src="' + asset(name) + '"');
    root.innerHTML = `<style>${theme}
      :host{display:block;position:relative;isolation:isolate}
      .page{direction:ltr}
      .preview-open{white-space:nowrap} .launch-row small{margin-top:0!important}
      .launch-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:24px;margin-top:24px}
      .launch-row .pill{height:44px;font-size:16px}
      .links{display:flex;gap:20px;flex-wrap:wrap}
      @media(max-width:760px){footer{flex-wrap:wrap;gap:16px}.links{order:3;width:100%}}
      @media(max-width:430px){.preview-open{font-size:13px;padding-inline:12px;gap:4px}.preview-open svg{display:none}}
    </style><div id="top" class="page">${content}</div>`;
    const studio = props.studio;
    if (studio) {
      prepareEdition(root,studio,asset,()=>actions.current.onLaunch(studio));
      root.querySelector('header .wordmark')!.setAttribute('href','/');
    }
    root.querySelectorAll<HTMLAnchorElement>('#directory [data-studio]').forEach(link => {
      link.href = '/' + link.dataset.studio;
    });
    const workspace = root.querySelector<HTMLButtonElement>('.preview-open')!;
    workspace.removeAttribute('data-open');
    workspace.firstChild!.textContent = 'Open workspace ';
    workspace.onclick = () => actions.current.onWorkspace();
    for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href="#workspace"]')) {
      link.href = '/app/home';
    }
    const info = root.querySelector('#studios > small')!;
    const row = document.createElement('div');
    row.className = 'launch-row';
    info.replaceWith(row);
    const launch = document.createElement('button');
    launch.dataset.launch = 'frame';
    launch.className = 'pill';
    launch.onclick = () => actions.current.onLaunch(studioIds[launch.dataset.launch!]);
    row.append(info, launch);
    const details = document.createElement('a');
    details.className = 'text-link';
    details.textContent = 'Studio page ↗';
    const updateLink = () => { details.href = '/' + launch.dataset.launch; };
    const observer = new MutationObserver(updateLink);
    observer.observe(launch, {attributes:true, attributeFilter:['data-launch']});
    updateLink();
    row.append(details);
    root.querySelector('footer .wordmark')!.insertAdjacentHTML('afterend',
      '<div class="links"><a href="/app/templates">Templates</a><a href="/pricing">Pricing</a><a href="/roadmap">Roadmap</a><a href="/app/home">Workspace</a></div>');
    root.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(link => {
      link.addEventListener('click', event => {
        event.preventDefault();
        root.getElementById(link.hash.slice(1))?.scrollIntoView({
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      });
    });
    const stopBlocks = studio === 'frame' ? mountBlocky(root.querySelector('#workspace')) : undefined;
    const dispose = window.mountCalqueLanding(root, asset);
    const stopDemo = attachDemo(root);
    if (location.hash) root.getElementById(location.hash.slice(1))?.scrollIntoView();
    return () => {
      stopBlocks?.();
      stopDemo();
      observer.disconnect(); dispose();
      fonts.remove();
      root.replaceChildren();
    };
  }, [props.studio]);
  return <div ref={host} />;
}



