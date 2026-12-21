import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_WORKSPACE_RECENTS,
  applyFilePickerSelection,
  createWorkFileFromDesktopPath,
  createWorkFileFromFile,
  filterCompatibleRecents,
  isWorkFileCompatible,
  resolvePreloadForTool,
  useWorkspaceStore,
  workFileToEngineInput,
} from '../src/store/useWorkspaceStore';
import { parsePrefillOptions } from '../src/utils/toolOptionsPrefill';

function makeMockFile(name: string, content: string, type: string): File {
  return new File([content], name, { type });
}

test('workspace store: set, replace, and clear current files per kind', () => {
  const store = useWorkspaceStore.getState();
  store.resetAll();

  const pdfA = createWorkFileFromFile(makeMockFile('a.pdf', 'pdf-a', 'application/pdf'));
  const imgA = createWorkFileFromFile(makeMockFile('photo.png', 'img-a', 'image/png'));
  const docA = createWorkFileFromFile(
    makeMockFile('report.docx', 'doc-a', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
  );

  store.setCurrent('pdf', [pdfA]);
  store.setCurrent('image', [imgA]);
  store.setCurrent('office', [docA]);

  let s = useWorkspaceStore.getState();
  assert.equal(s.currentPdf?.name, 'a.pdf');
  assert.equal(s.currentImage?.name, 'photo.png');
  assert.equal(s.currentOffice?.name, 'report.docx');

  // Replace PDF without disturbing image or office
  const pdfB = createWorkFileFromFile(makeMockFile('b.pdf', 'pdf-b-longer', 'application/pdf'));
  store.replaceCurrent('pdf', pdfB);
  s = useWorkspaceStore.getState();
  assert.equal(s.currentPdf?.name, 'b.pdf');
  assert.equal(s.currentPdfs.length, 1);
  assert.equal(s.currentImage?.name, 'photo.png');
  assert.equal(s.currentOffice?.name, 'report.docx');

  // Clear PDF only
  store.clearCurrent('pdf');
  s = useWorkspaceStore.getState();
  assert.equal(s.currentPdf, null);
  assert.equal(s.currentPdfs.length, 0);
  assert.equal(s.currentImage?.name, 'photo.png');
});

test('workspace store: multi-file lists add and remove cleanly', () => {
  const store = useWorkspaceStore.getState();
  store.resetAll();

  const p1 = createWorkFileFromFile(makeMockFile('1.pdf', 'one', 'application/pdf'));
  const p2 = createWorkFileFromFile(makeMockFile('2.pdf', 'two', 'application/pdf'));
  const p3 = createWorkFileFromFile(makeMockFile('3.pdf', 'three', 'application/pdf'));

  store.setCurrent('pdf', [p1]);
  store.addToCurrent('pdf', [p2, p3]);
  assert.equal(useWorkspaceStore.getState().currentPdfs.length, 3);
  assert.equal(useWorkspaceStore.getState().currentPdf?.name, '1.pdf');

  store.removeFromList('pdf', p1.id);
  const s = useWorkspaceStore.getState();
  assert.deepEqual(
    s.currentPdfs.map((f) => f.name),
    ['2.pdf', '3.pdf'],
  );
  assert.equal(s.currentPdf?.name, '2.pdf');
});

test('workspace store: recents capped at 10, newest first, and de-duplicated', () => {
  const store = useWorkspaceStore.getState();
  store.resetAll();

  const files = Array.from({ length: 13 }, (_, i) =>
    createWorkFileFromFile(makeMockFile(`doc_${i}.pdf`, `payload-${i}`, 'application/pdf')),
  );
  for (const f of files) {
    store.replaceCurrent('pdf', f);
  }

  let recents = useWorkspaceStore.getState().recents;
  assert.equal(recents.length, MAX_WORKSPACE_RECENTS);
  assert.equal(recents[0].name, 'doc_12.pdf');
  assert.equal(recents[9].name, 'doc_3.pdf');

  // Re-adding doc_10 should move it to front without duplicating
  const dup = createWorkFileFromFile(makeMockFile('doc_10.pdf', 'payload-10', 'application/pdf'));
  store.replaceCurrent('pdf', dup);
  recents = useWorkspaceStore.getState().recents;
  assert.equal(recents.length, MAX_WORKSPACE_RECENTS);
  assert.equal(recents[0].name, 'doc_10.pdf');
  assert.equal(recents.filter((r) => r.name === 'doc_10.pdf').length, 1);

  // Clear recents
  store.clearRecents();
  assert.equal(useWorkspaceStore.getState().recents.length, 0);
});

test('workspace store: compatibility filtering and preload without auto-run', () => {
  const store = useWorkspaceStore.getState();
  store.resetAll();

  const pdf = createWorkFileFromFile(makeMockFile('invoice.pdf', 'pdf', 'application/pdf'));
  const img = createWorkFileFromFile(makeMockFile('logo.png', 'png', 'image/png'));
  const xls = createWorkFileFromFile(
    makeMockFile('sheet.xlsx', 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
  );

  store.setCurrent('pdf', [pdf]);
  store.setCurrent('office', [xls]);

  // Image tool when only PDF + Office exist -> empty preload
  const imgPreload = resolvePreloadForTool(useWorkspaceStore.getState(), ['image'], false);
  assert.equal(imgPreload.length, 0);

  // PDF tool preloads PDF
  const pdfPreload = resolvePreloadForTool(useWorkspaceStore.getState(), ['pdf'], false);
  assert.equal(pdfPreload.length, 1);
  assert.equal(pdfPreload[0].name, 'invoice.pdf');

  // Recent dropdown filtering
  store.setCurrent('image', [img]);
  const allRecents = useWorkspaceStore.getState().recents;
  assert.deepEqual(
    filterCompatibleRecents(allRecents, ['image']).map((r) => r.name),
    ['logo.png'],
  );
  assert.deepEqual(
    filterCompatibleRecents(allRecents, ['office']).map((r) => r.name),
    ['sheet.xlsx'],
  );
  assert.equal(isWorkFileCompatible(pdf, ['image']), false);
  assert.equal(isWorkFileCompatible(img, ['pdf', 'image']), true);
});

test('workspace store: missing desktop file is detected and flagged', async () => {
  const store = useWorkspaceStore.getState();
  store.resetAll();

  const missingPath = 'C:\\Users\\Demo\\deleted.pdf';
  const wf = createWorkFileFromDesktopPath(missingPath, { name: 'deleted.pdf', size: 1024 });
  store.setCurrent('pdf', [wf]);

  const res = await workFileToEngineInput(wf, {
    isDesktop: true,
    fileExists: async () => false,
    readFilesFromPaths: async () => {
      throw new Error('ENOENT');
    },
  });
  assert.equal(res.missing, true);
  assert.equal(res.input, null);

  store.markFileMissing(wf.id, true);
  assert.equal(useWorkspaceStore.getState().currentPdf?.missing, true);

  // Removing clears missing file cleanly
  store.removeFromList('pdf', wf.id);
  assert.equal(useWorkspaceStore.getState().currentPdf, null);
});

test('workspace store: useResultAsCurrent replaces current file for matching kind', () => {
  const store = useWorkspaceStore.getState();
  store.resetAll();

  const outPdf = {
    name: 'compressed.pdf',
    mimeType: 'application/pdf',
    bytes: new Uint8Array([1, 2, 3, 4]),
  };
  const wf = store.useResultAsCurrent(outPdf);
  assert.equal(wf.kind, 'pdf');
  assert.equal(useWorkspaceStore.getState().currentPdf?.name, 'compressed.pdf');
  assert.equal(useWorkspaceStore.getState().recents[0]?.name, 'compressed.pdf');
});

test('component helper: New file picker Cancel keeps existing file untouched', () => {
  const oldFile = createWorkFileFromFile(makeMockFile('keep.pdf', 'old', 'application/pdf'));
  const newFile = createWorkFileFromFile(makeMockFile('replace.pdf', 'new', 'application/pdf'));

  // Cancel returns empty array or null -> keep old file
  assert.deepEqual(applyFilePickerSelection([oldFile], [], 'replace'), [oldFile]);
  assert.deepEqual(applyFilePickerSelection([oldFile], null, 'replace'), [oldFile]);
  assert.deepEqual(applyFilePickerSelection([oldFile], undefined, 'replace'), [oldFile]);

  // Real selection replaces old file
  assert.deepEqual(applyFilePickerSelection([oldFile], [newFile], 'replace'), [newFile]);

  // Append keeps old and adds new
  assert.deepEqual(applyFilePickerSelection([oldFile], [newFile], 'append'), [oldFile, newFile]);
});

test('desktop ring open-tool-with-files: pending options are consumed once and parsed for prefill', () => {
  const store = useWorkspaceStore.getState();
  store.resetAll();

  store.setPendingToolOptions('imageUtilities', { width: 800, height: 600, quality: 0.75 });
  const consumed = store.consumePendingToolOptions('imageUtilities');
  assert.deepEqual(consumed, { width: 800, height: 600, quality: 0.75 });
  // Second consume returns null (one-shot)
  assert.equal(store.consumePendingToolOptions('imageUtilities'), null);

  const parsedImg = parsePrefillOptions('imageUtilities', consumed);
  assert.equal(parsedImg.imgUtilTab, 'resize');
  assert.equal(parsedImg.resizeW, '800');
  assert.equal(parsedImg.resizeH, '600');
  assert.equal(parsedImg.imgQuality, 0.75);

  const parsedCompress = parsePrefillOptions('compress', { level: 'high' });
  assert.equal(parsedCompress.compressLevel, 'high');

  const parsedWord = parsePrefillOptions('pdfToWord', { mode: 'hybrid' });
  assert.equal(parsedWord.wordMode, 'hybrid');

  const parsedOffice = parsePrefillOptions('officeToPdf', { mode: 'exact', dpi: 200, pageSize: 'letter' });
  assert.equal(parsedOffice.officeMode, 'exact');
  assert.equal(parsedOffice.officeDpi, 200);
  assert.equal(parsedOffice.officePageSize, 'letter');
});
