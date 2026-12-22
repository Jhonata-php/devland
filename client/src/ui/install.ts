// Celular: convite para instalar o DevLand como app, mostrado depois do login a quem está no navegador. No Android o
// botão abre a instalação do próprio navegador; no iPhone não há como pedir por código, então mostra o caminho.
import { tr } from '../../../shared/i18n';
import { h } from './dom';

const DISMISSED = 'devland.install.dismissed';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
}

let deferred: InstallEvent | undefined;
let show: (() => void) | undefined;

// O evento pode chegar antes de a tela montar: guarda desde que o módulo carrega.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    show?.();
  });
}

export type InstallHint = 'button' | 'ios' | undefined;

/** O que oferecer: nada no computador, já instalado ou depois de "Agora não". */
export function installHint(o: { phone: boolean; standalone: boolean; dismissed: boolean; ios: boolean; canPrompt: boolean }): InstallHint {
  if (!o.phone || o.standalone || o.dismissed) return undefined;
  return o.canPrompt ? 'button' : o.ios ? 'ios' : undefined;
}

export function mountInstallHint(root: HTMLElement): void {
  if (typeof window === 'undefined' || !window.matchMedia) return;
  let card: HTMLElement | undefined;
  const dismiss = () => {
    card?.remove();
    card = undefined;
    try {
      localStorage.setItem(DISMISSED, '1');
    } catch {
      // sem armazenamento: só some agora
    }
  };
  show = () => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISSED) === '1';
    } catch {
      // sem armazenamento
    }
    const hint = installHint({
      phone: window.matchMedia('(max-width: 600px) and (pointer: coarse)').matches,
      standalone: window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
      dismissed,
      ios: /iPhone|iPad|iPod/.test(navigator.userAgent),
      canPrompt: !!deferred,
    });
    if (!hint || card) return;
    const install = () => {
      void deferred?.prompt();
      deferred = undefined;
      dismiss();
    };
    card = h('div', { class: 'ui-install', attrs: { role: 'dialog', 'aria-label': tr('Instalar o app') } },
      h('img', { attrs: { src: '/assets/brand/icon-192.png', alt: '', width: '40', height: '40' } }),
      h('div', { class: 'ui-install__text' },
        h('b', { text: tr('Instalar o app') }),
        h('span', { text: hint === 'ios' ? tr('No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.') : tr('Abre em tela cheia, direto da tela inicial do celular.') })),
      h('div', { class: 'ui-install__actions' },
        h('button', { class: 'ui-install__later', type: 'button', text: tr('Agora não'), on: { click: dismiss } }),
        hint === 'button' ? h('button', { class: 'ui-install__go', type: 'button', text: tr('Instalar'), on: { click: install } }) : null));
    root.append(card);
  };
  show();
}
