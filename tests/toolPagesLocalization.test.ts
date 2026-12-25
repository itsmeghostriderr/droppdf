import assert from 'node:assert/strict';
import test from 'node:test';
import { ALLOWED_LANGUAGES, getTranslations, loadLanguagePack } from '../src/i18n/translations';
import { TOOL_ROUTES } from '../src/config/routes';
import {
  getToolLimitGuidance,
  getToolPageContent,
  getToolPageLocalizedHeader,
  PUBLIC_TOOL_PAGE_UI,
  TOOL_PAGE_LOCALIZED_CONTENT,
} from '../src/content/toolPages';

test('All 24 public tool pages expose complete content for all six locales', async () => {
  await Promise.all(ALLOWED_LANGUAGES.filter((language) => language !== 'en').map(loadLanguagePack));

  assert.equal(TOOL_ROUTES.length, 24);
  for (const route of TOOL_ROUTES) {
    const localized = TOOL_PAGE_LOCALIZED_CONTENT[route.id];
    assert.ok(localized, `Missing localized content for ${route.id}`);
    for (const language of ALLOWED_LANGUAGES) {
      const content = getToolPageContent(route.id, language);
      assert.ok(content.subtitle.trim(), `Missing subtitle: ${route.id}/${language}`);
      assert.equal(content.howTo.length, 4, `Wrong workflow shape: ${route.id}/${language}`);
      assert.equal(content.tips.length, 3, `Wrong tips shape: ${route.id}/${language}`);
      assert.ok(content.limitsNote.trim(), `Missing limits: ${route.id}/${language}`);
      assert.equal(content.faq.length, 3, `Wrong FAQ shape: ${route.id}/${language}`);
      for (const faq of content.faq) {
        assert.ok(faq.q.trim() && faq.a.trim(), `Incomplete FAQ: ${route.id}/${language}`);
      }
    }

    const english = getToolPageContent(route.id, 'en');
    for (const language of ALLOWED_LANGUAGES.filter((item) => item !== 'en')) {
      const translated = getToolPageContent(route.id, language);
      assert.notEqual(translated.subtitle, english.subtitle, `${route.id} subtitle did not change to ${language}`);
      assert.notEqual(translated.howTo[0], english.howTo[0], `${route.id} workflow did not change to ${language}`);
      assert.notEqual(translated.tips[0], english.tips[0], `${route.id} tips did not change to ${language}`);
      assert.notEqual(translated.limitsNote, english.limitsNote, `${route.id} limits did not change to ${language}`);
      assert.notEqual(translated.faq[0].q, english.faq[0].q, `${route.id} FAQ did not change to ${language}`);

      const guidance = getToolLimitGuidance(route.id, language);
      assert.ok(guidance.summary, `Missing localized limit summary: ${route.id}/${language}`);
      assert.notEqual(
        guidance.summary,
        getToolLimitGuidance(route.id, 'en').summary,
        `Limit summary fell back to English: ${route.id}/${language}`,
      );
      assert.equal(guidance.note, undefined, `Unexpected untranslated limit note: ${route.id}/${language}`);
    }

    for (const language of ALLOWED_LANGUAGES) {
      const header = getToolPageLocalizedHeader(route.id, language, route.h1);
      assert.ok(header.h1.trim() && header.subtitle.trim(), `Missing header: ${route.id}/${language}`);
    }
  }

  for (const language of ALLOWED_LANGUAGES) {
    assert.ok(PUBLIC_TOOL_PAGE_UI[language].docsLimits.trim());
    assert.ok(PUBLIC_TOOL_PAGE_UI[language].ringBody.trim());
    const localizedNames = getTranslations(language).tools;
    const relatedRoutes = TOOL_ROUTES.filter((route) =>
      TOOL_ROUTES.some((current) => current.category === route.category && current.id !== route.id),
    );
    for (const route of relatedRoutes) {
      const label = localizedNames[route.id].name;
      assert.ok(label.trim(), `Missing related-tool label: ${route.id}/${language}`);
      if (language !== 'en') {
        assert.notEqual(label, route.name, `Related-tool label fell back to English: ${route.id}/${language}`);
      }
    }

    if (language !== 'en') {
      const workflowAction = {
        hi: 'फ़ाइलें प्रोसेस करें',
        zh: '处理文件',
        es: 'Procesar archivos',
        fr: 'Traiter les fichiers',
        ar: 'معالجة الملفات',
      }[language];
      const allCopy = TOOL_ROUTES.map((route) => {
        const copy = getToolPageContent(route.id, language);
        return [...copy.howTo, ...copy.tips, copy.limitsNote, ...copy.faq.flatMap((faq) => [faq.q, faq.a])].join(' ');
      });
      assert.ok(
        allCopy.some((copy) => copy.includes(workflowAction)),
        `Missing translated action label for ${language}`,
      );
      assert.ok(
        allCopy.every((copy) => !/Process Files|Click Process\b|Pulsa Process\b|Cliquez sur Process\b|点击 Process\b|انقر Process\b/.test(copy)),
        `English action label leaked into ${language} tool content`,
      );

      const localizedTools = TOOL_ROUTES.map((route) => getToolPageContent(route.id, language));
      assert.ok(new Set(localizedTools.map((copy) => copy.howTo.join('|'))).size >= 20);
      assert.ok(new Set(localizedTools.map((copy) => copy.tips.join('|'))).size >= 20);
      assert.ok(new Set(localizedTools.map((copy) => copy.limitsNote)).size >= 20);
      assert.ok(new Set(localizedTools.map((copy) => copy.faq.map((faq) => faq.q).join('|'))).size >= 20);
    }
  }
});
