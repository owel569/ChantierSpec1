import JSZip from 'jszip';
import { MVP_FILES_PART_1, type MvpCodeFile } from '../data/mvpFilesPart1';
import { MVP_FILES_PART_2 } from '../data/mvpFilesPart2';

export const ALL_MVP_FILES: MvpCodeFile[] = [...MVP_FILES_PART_1, ...MVP_FILES_PART_2];

export function downloadSingleCodeFile(file: MvpCodeFile) {
  const name = file.path.split('/').pop() || 'file.txt';
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadMvpZipArchive() {
  const zip = new JSZip();
  for (const file of ALL_MVP_FILES) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'chantierspec-mvp-nextjs-postgis.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
