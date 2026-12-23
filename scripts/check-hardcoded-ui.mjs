import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';

const sourceRoot = path.resolve('src');
const skippedDirectories = new Set(['i18n', 'locales']);
const visibleAttributes = new Set(['aria-label', 'alt', 'placeholder', 'title']);
const allowedText = new Set([
  'PDF',
  'Base64',
  'UTF-8',
  'UTF-16',
  'ASCII',
  'Hex',
  'HTML',
  'CSS',
  'URL',
  'URI',
  'HTTP',
  'HTTPS',
  'API',
  'JSON',
  'XML',
  'OCR',
  'PNG',
  'JPG',
  'JPEG',
  'WebP',
  'SVG',
  'MP3',
  'WAV',
  'OGG',
  'MP4',
  'WebM',
  'ZIP',
  'DOCX',
  'XLSX',
  'PPTX',
  'Windows',
  'Linux',
  'macOS',
  'Android',
  'iOS',
  'Chrome',
  'Firefox',
  'Safari',
  'Edge',
  'DropPDF',
  'House Of Vibes',
  'Buy Me a Coffee',
  'Ctrl+Shift+D',
  'Enter',
  'Shift',
  'Ctrl',
  'Alt',
  'Esc',
  'UTF-8, UTF-16, ISO-8859-1, Windows-1252, ASCII',
  'Aryan Virani',
  'SHA-256',
  'AES-256',
  'Helvetica',
  'Times',
  'Courier',
  'UTF-16 LE',
  'UTF-16 BE',
  'ISO-8859-1',
  'MIME',
  'LF',
  'CRLF',
  'BOM',
  'POST',
  'PUT',
  'PATCH',
  'GET',
  'Linux AppImage',
  'Linux .deb',
  'Merged.pdf',
  'Invoice.pdf',
  'Tax papers.pdf',
  'eng · hin · guj',
  'pdf-lib, pdf.js, qpdf WASM, Tesseract WASM, ONNX',
  'https://api.example.com/endpoint',
  'C:\\Users\\You\\Documents\\DropPDF Output',
  'ms',
  'MB',
  '.msi',
  '.pdf',
  '.docx / .xlsx',
  '.xlsx / .docx',
  'AppImage',
  'Debian / Ubuntu (.deb)',
  'LF (\\n)',
  'CRLF (\\r\\n)',
  'application/octet-stream',
  'idle',
  'PAD',
  'Basic dXNlcjpwYTpzcyE=',
  'https://example.com/search?q=hello',
  '<h1>Hello from DropPDF</h1>',
  'body { color: #0f9d8a; }',
  'begin 644 hello.txt ... ` end',
]);

const issues = [];

function isAllowed(value) {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized || allowedText.has(normalized)) return true;
  const terms = [...allowedText]
    .sort((left, right) => right.length - left.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const technicalTerms = new RegExp(terms.join('|'), 'g');
  const stripped = normalized
    .replace(technicalTerms, '')
    .replace(/\d+(?:\.\d+)?(?:\s?(?:MB|GB|KB|%|×))?/g, '')
    .replace(/[^\p{L}]/gu, '');
  return stripped.length === 0;
}

function record(value, file, node) {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized || isAllowed(normalized)) return;
  if (!/\p{L}{2,}/u.test(normalized)) return;
  issues.push(`${path.relative(process.cwd(), file)}:${node.loc?.start.line ?? 0}: ${JSON.stringify(normalized)}`);
}

function checkVisibleExpression(expression, file) {
  if (!expression || typeof expression !== 'object') return;
  if (expression.type === 'StringLiteral') {
    record(expression.value, file, expression);
  } else if (expression.type === 'TemplateLiteral' && expression.expressions.length === 0) {
    record(expression.quasis[0]?.value.cooked ?? '', file, expression);
  } else if (expression.type === 'ConditionalExpression') {
    checkVisibleExpression(expression.consequent, file);
    checkVisibleExpression(expression.alternate, file);
  } else if (expression.type === 'LogicalExpression' && (expression.operator === '||' || expression.operator === '??')) {
    checkVisibleExpression(expression.right, file);
  }
}

function visit(node, file, parentTag = '') {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'JSXElement') {
    const name = node.openingElement.name;
    const tag = name.type === 'JSXIdentifier' ? name.name : '';
    for (const child of node.children) {
      if (child.type === 'JSXExpressionContainer' && tag !== 'code' && tag !== 'pre') {
        checkVisibleExpression(child.expression, file);
      }
      visit(child, file, tag);
    }
    for (const attribute of node.openingElement.attributes) {
      if (
        attribute.type === 'JSXAttribute' &&
        attribute.name.type === 'JSXIdentifier' &&
        visibleAttributes.has(attribute.name.name)
      ) {
        const value = attribute.value;
        if (value?.type === 'StringLiteral') record(value.value, file, value);
        if (value?.type === 'JSXExpressionContainer') {
          checkVisibleExpression(value.expression, file);
        }
      }
    }
    return;
  }
  if (node.type === 'JSXText' && parentTag !== 'code' && parentTag !== 'pre') {
    record(node.value, file, node);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'comments') continue;
    if (Array.isArray(value)) {
      for (const child of value) visit(child, file, parentTag);
    } else if (value && typeof value === 'object') {
      visit(value, file, parentTag);
    }
  }
}

function scan(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!skippedDirectories.has(entry.name)) scan(file);
      continue;
    }
    if (!/\.[jt]sx?$/.test(entry.name) || /\.(test|spec)\.[jt]sx?$/.test(entry.name)) continue;
    const source = fs.readFileSync(file, 'utf8');
    const ast = parse(source, {
      sourceType: 'unambiguous',
      plugins: ['typescript', 'jsx'],
      errorRecovery: false,
    });
    visit(ast, file);
  }
}

scan(sourceRoot);
if (issues.length) {
  console.error(`Hardcoded UI text check failed (${issues.length} string(s)):`);
  for (const issue of issues.slice(0, 100)) console.error(`  - ${issue}`);
  if (issues.length > 100) console.error(`  ...and ${issues.length - 100} more.`);
  process.exitCode = 1;
} else {
  console.log('Hardcoded UI text check passed.');
}
