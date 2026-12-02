"""Adapt previous regression interactions to the new mobile controls."""
from pathlib import Path
import re
import sys

here = Path(__file__).resolve()
verification = next((p / '.codex' / 'verification' for p in here.parents if (p / '.codex' / 'verification').is_dir()), here.parents[4])
case = sys.argv[1]
filename = {
    'p': 'focused-regression.cjs',
    'wave1': 'wave1-regression.cjs',
    'wave2': 'wave2-regression.cjs',
    'batch2': 'batch2-regression.cjs',
    'pc': 'user-10-fixes-regression.cjs',
}[case]
source_dir = '2026-12-01-user-10-fixes' if case == 'pc' else '2026-12-01-task2-4fixes'
source = (verification / source_dir / filename).read_text()
source = re.sub(r'http://127\.0\.0\.1:188(?:72|73|87)', 'http://127.0.0.1:18889', source)
source = re.sub(r'(width:\s*1440,\s*height:\s*)\d+', r'\g<1>900', source)
source = re.sub(r'(const mobile = await context\.newPage\([^\n]*\);)',r'\1\n    await mobile.setViewportSize({width:390,height:844});',source)
for name, value in [('srSystems','CCTV'),('srObjectives','Fault Report')]:
    chip = f'''await mobile.locator('label:has(input[name={name}][value="{value}"])').click();'''
    source = re.sub(
        rf"await (?:mobile|form)\.locator\('\[name={name}\]'\)\.selectOption\('{value}'(?:,\{{force:true\}})?\);|await choose\(mobile,'\[name={name}\]','{value}'\);",
        lambda _: chip, source,
    )

step2 = """await mobile.locator('[data-wizard-step="1"]').click();"""
step3 = """await mobile.locator('[data-wizard-step="2"]').click();"""
if case in ('p','wave1','wave2'):
    source = re.sub(r"await (?:mobile|form)\.locator\('\[data-action=sample-photo\]'\)\.click\(\);",
        lambda _: "await sampleReportPhotos(mobile);", source)
    source = """async function sampleReportPhotos(page) {
  await page.locator('[data-wizard-step="1"]').click();
  await page.locator('[data-action=sample-photo]').click();
  await page.locator('[data-wizard-step="2"]').click();
}
""" + source
if case in ('p','wave1','wave2','pc'):
    source = re.sub(r"^( +)(await (?:mobile|form)\.locator\('\[name=signedBy\]'\)\.fill\()",lambda m:m[1]+step3+'\n'+m[1]+m[2], source, flags=re.M)
if case == 'p':
    source = source.replace('browser.newContext()', 'browser.newContext({viewport:{width:1440,height:900}})')
    source = source.replace("page.on('pageerror', error => errors.push(error.message));", """page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });""")
    source = source.replace("assert.match(await mobile.locator('section').filter({has:mobile.getByRole('heading',{name:'成交維修清單'})}).innerText(), /200/);",
        """await mobile.locator('details summary').filter({hasText:'成交維修清單'}).click();
        assert.match(await mobile.locator('details').filter({hasText:'成交維修清單'}).innerText(), /200/);""")
    source = source.replace("mobile.locator('.cp-items tbody td').allTextContents(),['R2 測試物料','M-2','2','件']",
        "mobile.locator('.wizard-item > *').allTextContents(),['R2 測試物料','M-2','2 件']")
    source = source.replace("await mobile.locator('.ba-slots[data-kind=\"Before\"] input').first().setInputFiles(png);",
        step2+"\n        await mobile.locator('.ba-slots[data-kind=\"Before\"] input').first().setInputFiles(png);")
    source = source.replace("await mobile.locator('.ba-slots[data-kind=\"Before\"] img').waitFor();",
        """await mobile.locator('.ba-slots[data-kind="Before"] img').waitFor();
        await mobile.locator('[data-wizard-step="0"]').click();""")

    source = source.replace("await mobile.locator('[name=needQuote]').selectOption('no',{force:true});", "")
    source = source.replace(step3+"\n      await mobile.locator('[name=signedBy]')",
        step3+"\n      await mobile.locator('[name=needQuote]').selectOption('no',{force:true});\n      await mobile.locator('[name=signedBy]')")
elif case == 'wave1':
    source = source.replace("await choose(mobile,'[name=needQuote]','no');", "")
    source = source.replace(step3+"\n      await form.locator('[name=signedBy]')",
        step3+"\n      await choose(mobile,'[name=needQuote]','no');\n      await form.locator('[name=signedBy]')")
elif case == 'wave2':
    source = source.replace("if(needsQuote)await choose(mobile,'[name=needQuote]',needsQuote);", "")
    source = source.replace(step3+"\n      await form.locator('[name=signedBy]')",
        step3+"\n      if(needsQuote)await choose(mobile,'[name=needQuote]',needsQuote);\n      await form.locator('[name=signedBy]')")
    source = source.replace("await branch.locator('[data-action=branch-accept]').click();",
        """await branch.locator('[data-action=branch-accept]').click();
      await branch.locator('[data-action=branch-arrive]').click();""")
    source = source.replace("await instantForm.locator('[name=instantQuote]').check();",
        """await instantForm.locator('.instant-repair summary').click();
    await instantForm.locator('[name=instantQuote]').check();""")
    source = re.sub(r" *await instantForm\.locator.*add-line.*\.click\(\);\n","",source)
    source = source.replace("await mobile.locator('[data-ui=roles]').click();","await mobile.locator('[data-ui=roles]').first().click();")
print(source)
