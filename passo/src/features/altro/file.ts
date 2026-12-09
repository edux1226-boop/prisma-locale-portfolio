import type { Repository } from '../../data/repository';
import { nomeFileBackup } from '../../domain/backup';

/**
 * Salva un file. Su iPhone, in un'app installata, il download classico non sempre
 * funziona: si prova prima il foglio di condivisione (da cui "Salva su File").
 */
export async function salvaFile(nome: string, contenuto: string, tipo: string): Promise<'condiviso' | 'scaricato' | 'annullato'> {
  const blob = new Blob([contenuto], { type: tipo });
  const file = new File([blob], nome, { type: tipo });
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: nome });
      return 'condiviso';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'annullato';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'scaricato';
}

export async function esportaBackup(repo: Repository): Promise<boolean> {
  const dati = await repo.esporta();
  const esito = await salvaFile(nomeFileBackup(new Date()), JSON.stringify(dati, null, 1), 'application/json');
  if (esito === 'annullato') return false;
  await repo.salvaImpostazioni({ ultimoBackup: new Date().toISOString() });
  return true;
}
