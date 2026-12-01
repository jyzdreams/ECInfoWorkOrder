"""Replay existing business assertions through the new mobile entry points."""
from pathlib import Path
import re
import subprocess
import sys

case = sys.argv[1]
scripts = Path(__file__).resolve().parent
if case == 'roles':
    source = (scripts / 'role-overhaul.cjs').read_text()
    source = source.replace("path.resolve(__dirname,'../samples')","path.resolve('mobile/samples')")
    source = source.replace("['tasks','reports','materials']","['transport','reports','materials']")
    source = re.sub(r"    assert\(!\(await button\(master,'上傳收據'\).isVisible\(\)\)\);.*?    await choose\(master,'needQuote','yes'\);",
        """    assert.equal(await master.locator('#reportForm [name=transportMode]').count(),0);
    assert.match(await master.locator('.wizard-transport-hint').innerText(),/車資報銷/);
    await choose(master,'needQuote','yes');""", source, flags=re.S)
    for selector in ["await modal(master).locator('.report-summary').waitFor();", "const completed=modal(master).locator('.report-summary');"]:
        source = source.replace(selector, "await button(master,'返回任務').click();\n    "+selector, 1)
    source = source.replace("await form.locator('select').selectOption('周師傅',{force:true});",
        """await form.locator('[data-assignment-choice="周師傅"]').click();""")
    source = source.replace("name:'安排師傅及時間'","name:'確認派工'")
    source = source.replace("savedPhysical.report.srSystems,['CCTV','Access Control']",
        "savedPhysical.report.srSystems.slice().sort(),['Access Control','CCTV']")
    source = source.replace('只有的士顯示收據','車資移至獨立報銷入口')
else:
    source = subprocess.check_output([sys.executable,str(scripts/'role-overhaul-legacy.py'),case],text=True)
    if case in ('p','wave1','wave2'):
        source = re.sub(r"await (?:form|instantForm)(\.getByRole\('button',\{name:(?:`提交|\x27提交)[^\n]+\.click\(\);)",
            r"await mobile\1",source)
        source = re.sub(
            r"^( +)(await mobile\.waitForURL\('\*\*/#/tasks/'[^\n]+)$",
            lambda m:m[1]+"await mobile.getByRole('button',{name:'返回任務',exact:true}).click();\n"+m[1]+m[2],source, flags=re.M
        )
print(source)
