import { $ } from '../utils/format.js';

export function openModal(html) {
  const modal = $('#modal');
  const backdrop = $('#modalBackdrop');
  if (!modal || !backdrop) return;
  modal.innerHTML = html;
  backdrop.classList.add('show');
  document.body.style.overflow = 'hidden';
}

export function closeModal() {
  const backdrop = $('#modalBackdrop');
  if (!backdrop) return;
  backdrop.classList.remove('show');
  document.body.style.overflow = '';
}
