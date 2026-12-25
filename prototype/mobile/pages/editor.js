import {db,quotationFor,linkMode} from '../store.js';
import {esc,heading,field,button,icon} from '../components/ui.js';
import {values} from './reports.js';

const workflow=globalThis.ecFieldWorkflow;
const star='<span class="req" aria-hidden="true">*</span>';
export const steps = ['施工記錄','照片與單據','簽認與提交'];

function chips(name,label,options,value,otherName,otherLabel,otherValue){
  const selected=values(value);
  const choices=[...new Set([...options,...selected])];
  return `<div class="wizard-chips" role="group" aria-label="${label}"><h4>${label} ${star}</h4><div>
    ${choices.map(option=>`<label><input type="checkbox" name="${name}" value="${esc(option)}" ${selected.includes(option)?'checked':''}><span>${esc(option)}</span></label>`).join('')}
  </div><label class="wizard-other" data-other-for="${name}" ${selected.includes('Others')?'':'hidden'}>${otherLabel}<input name="${otherName}" value="${esc(otherValue||'')}" maxlength="200" ${selected.includes('Others')?'':'disabled'}></label></div>`;
}

function acceptedItems(t){
  const quote=quotationFor(t,db.quotes||[]);
  if(quote?.status!=='已中單'||!quote.items?.length)return '';
  return `<details class="panel wizard-fold"><summary>成交維修清單 <small>${quote.items.length} 項</small></summary>
    ${quote.totalAmount!=null?field('成交金額（HKD）',Number(quote.totalAmount).toLocaleString('en-HK')):''}
    ${quote.items.map(item=>`<div class="wizard-item"><strong>${esc(item.name)}</strong><span>${esc(item.spec || '')}</span><b>${esc(item.qty??'')} ${esc(item.unit||'')}</b></div>`).join('')}</details>`;
}

function instantSection(t,d){
  if(t.branchKey||t.category==='M'||quotationFor(t,db.quotes||[])?.status==='已中單')return '';
  return `<details class="panel wizard-fold instant-repair" ${d.fieldPaid||d.instantQuote?'open':''}>
    <summary>現場即時維修（先修後補）</summary>
    <label class="instant-check"><input type="checkbox" name="fieldPaid" ${d.fieldPaid?'checked':''}> 現場已收款</label>
    <div class="payment-details" role="group" aria-label="收款登記" data-field-payment ${d.fieldPaid?'':'hidden'}>
      <label>實收金額（HKD）<input name="fieldAmount" type="number" min="0.01" step="0.01" value="${esc(d.fieldAmount||'')}"></label>
      <label>收款方式<select name="fieldMethod"><option value="">請選擇</option>${workflow.paymentMethods.map(method=>`<option ${method===d.fieldMethod?'selected':''}>${method}</option>`).join('')}</select></label>
      <label>收據備註<textarea name="fieldReceiptNote" maxlength="500">${esc(d.fieldReceiptNote||'')}</textarea></label>
    </div>
    ${linkMode?`<label class="instant-check"><input type="checkbox" name="instantQuote" ${d.instantQuote?'checked':''}> 需後補報價</label><div data-instant-lines></div>`:''}
  </details>`;
}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hong_Kong',dateStyle:'short'}).format(new Date());

export const systemChoices=['Access Control','CCTV','Alarm','SMATV','IT','Car Park','Doorphone','Others'];
export const satisfactionChoices=['非常滿意','滿意','一般','不滿意'];
export function editor(t,d=db.drafts[t.draftKey||t.id]||t.report||{},revised=false){
  const cp=t.reportKind==='CP';
  const cpType=d.cpType || '電子完工紙';
  const group=(label,kind,count,required)=>`<div class="ba-group"><h4>${label} <span data-photo-required="${kind}">${required?star:'<span class="ui-optional">選填</span>'}</span></h4>
    <div class="ba-slots" data-kind="${kind}" data-count="${count}"></div></div>`;
  return `<details class="wizard-context"><summary><strong>${esc(t.customer)}</strong><span class="serial">${esc(t.id)} · ${t.reportKind}</span></summary>${field('合約編號',t.contractNo)}${field('服務地址',t.address)}</details>
    <form id="reportForm" novalidate>
      <div class="wizard-progress" role="group" aria-label="填單步驟">
        ${steps.map((name,i)=>`<button type="button" data-wizard-step="${i}" ${i===0?'aria-current="step"':''}><span>${i+1}</span>${name}</button>`).join('')}
      </div>
      <div data-wizard-error role="alert" id="formError" class="error" hidden></div>
      <section data-wizard-page="0">
        ${cp?acceptedItems(t):`<section class="panel sr-ocr">
          ${heading('拍照上傳 SR · 智能識別')}<div class="inline"><button type="button" class="primary" data-action="upload-ocr">${icon('camera')} 拍照／上傳 SR 圖片</button><button type="button" class="secondary" data-action="sample-ocr">試用示例 SR 識別</button></div>
          <input type="file" id="srOcrImage" accept="image/*,application/pdf" hidden><p data-ocr-result role="status" hidden></p>
        </section>`}
        <section class="panel">
          ${cp?`<label>完工單 CP 編號 ${star}<input name="cpNo" required ${revised?'readonly':''} value="${esc(d.cpNo||t.cpNo||'')}" placeholder="輸入完工單編號"></label>`:
            `<label>服務報告 SR 編號 ${linkMode?star:''}<input name="serviceReportNo" ${revised?'readonly':''} value="${esc(d.serviceReportNo??t.serviceReportNo??'')}" maxlength="24" ${linkMode?'required':''} placeholder="6 至 7 位數字"></label>`}
          <label>${cp?'完工日期':'服務日期'} ${star}<input name="serviceDate" type="date" required value="${esc(d.serviceDate||today())}"></label>
          ${chips('srSystems','系統',systemChoices,d.srSystems??t.srSystems,'srSystemOther','請說明其他系統',d.srSystemOther)}
          ${chips('srObjectives','工作目的',['Routine Check','Fault Report','Emergency Call','Others'],d.srObjectives??t.srObjectives,'srObjectiveOther','請說明其他目的',d.srObjectiveOther)}
          <div class="voice-field"><div><label for="completedWork">已完成工作 ${star}</label><button type="button" data-dictate="completedWork">🎤 語音輸入</button></div><textarea id="completedWork" name="completedWork" required maxlength="3000" placeholder="記錄檢查、維修及測試結果">${esc(d.completedWork||'')}</textarea></div>
          <div class="voice-field"><div><label for="faultResult">需跟進事項 ${star}</label><button type="button" data-dictate="faultResult">🎤 語音輸入</button></div><textarea id="faultResult" name="faultResult" required maxlength="3000" placeholder="如沒有，請填「無」">${esc(d.faultResult||'')}</textarea></div>
          <label>材料使用備註<textarea name="materialUse" placeholder="記錄現場用量及物料">${esc(d.materialUse||'')}</textarea></label>
        </section>
      </section>
      <section data-wizard-page="1" hidden>
        ${cp?`<section class="panel">${heading('完工紙類型')}<div class="cp-type" role="group" aria-label="完工紙類型">${['電子完工紙','實體完工紙'].map(type=>`<button type="button" class="${cpType===type?'primary':'secondary'}" aria-pressed="${cpType===type}" ${revised?'disabled':''} data-cp-type="${type}">${type}</button>`).join('')}</div>
          <input type="hidden" name="cpType" value="${esc(cpType)}"><p class="muted" data-cp-instructions></p></section>`:''}
        <section class="panel">${heading('照片與單據')}
          ${group('施工前（Before）','Before',2,cp)}${group('施工後（After）','After',2,cp)}
          ${group('已簽署正本（'+t.reportKind+'）',t.reportKind+'正本',1,cp&&cpType==='實體完工紙')}
          ${button('加入示例照片','sample-photo','secondary')}
        </section>
      </section>
      <section data-wizard-page="2" hidden>
        ${revised?'':`${instantSection(t,d)}
        <section class="panel" data-general-quote>${heading('報價需求')}
          <label>是否需要報價 ${star}<select name="needQuote" required><option value="">請選擇</option><option value="no" ${d.needQuote==='no'?'selected':''}>否</option><option value="yes" ${d.needQuote==='yes'?'selected':''}>是，轉公共報價待辦</option></select></label>
          <div data-general-lines><div data-quote-fields hidden><h3 data-instant-title hidden>現場維修明細</h3><div id="quoteLines"></div>${button('新增項目','add-line','secondary')}</div></div>
        </section>`}
        ${cp?'':`<section class="panel satisfaction-card">${heading('客戶滿意度')}<div role="group" aria-label="客戶滿意度">${satisfactionChoices.map(option=>`<label><input type="radio" name="customerSatisfaction" value="${option}" ${d.customerSatisfaction===option?'checked':''}><span>${option}</span></label>`).join('')}</div></section>`}
        <section class="panel" ${revised?'hidden':''}>${heading('客戶簽認')}
          <p data-physical-sign hidden>已採用實體完工紙簽署存檔。</p>
          <div data-electronic-sign><label>客戶簽署人姓名 ${star}<input name="signedBy" maxlength="80" value="${esc(d.signedBy||'')}"></label>
            <label class="instant-check"><input type="checkbox" name="signaturePending" ${d.signaturePending?'checked':''}> 客戶暫無法簽署（缺簽）</label>
            <div data-sign-pad><p class="muted">請客戶在下方簽名。</p><canvas id="signature" width="640" height="280" aria-label="客戶手寫簽名"></canvas>${button('清除簽名','clear-sign','secondary')}</div>
            <label data-sign-pending hidden>缺簽原因說明 ${star}<textarea name="missingSignatureReason" maxlength="500" aria-required="true">${esc(d.missingSignatureReason||'')}</textarea></label></div>
        </section>
        ${revised?'':'<p class="muted wizard-transport-hint">提交後可於「車資報銷」獨立填報本次車資。</p>'}
      </section>
      <div class="actionbar wizard-footer">
        <button type="button" form="reportForm" class="secondary" data-wizard-move="-1" hidden>上一步</button>
        ${button('儲存草稿','draft','secondary')}
        <button type="button" form="reportForm" class="primary" data-wizard-move="1">下一步</button>
        <button class="primary" type="submit" form="reportForm" data-wizard-submit hidden>${revised?'儲存報告':'提交 '+t.reportKind}</button>
      </div>
    </form>`;
}
