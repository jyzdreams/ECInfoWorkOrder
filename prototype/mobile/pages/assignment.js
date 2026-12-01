import {db,identityOptions,dispatchable,hkDate} from '../store.js';
import {esc,heading,tag} from '../components/ui.js';

const demoMasters=[
  ['周師傅','2區','保養、弱電維修'],['吳師傅','1區','緊急維修、設備檢查'],
  ['黃師傅','3區','保養、系統巡檢'],['梁師傅','2區','門禁、現場協調']
];
const active=new Set(['待確認','待處理','處理中','已分派']);
export function candidates(){
  const identities=identityOptions().filter(person=>person.role==='MASTER');
  const fallback=demoMasters.map(([person,area,skills])=>({person,area,skills}));
  const catalog=identities.some(person=>!person.demo)
    ? identities : [...fallback,...identities.filter(person=>!fallback.some(item=>item.person===person.person))];
  const day=hkDate();
  return catalog.map(person=>{
    const demo=fallback.find(item=>item.person===person.person);
    const today=db.tickets.filter(t=>t.status!=='已取消').flatMap(t=>Object.values(t.workBranches||{'':t})).filter(work=>{
      const date=work.scheduleDate||work.schedule||work.arrivedAt||work.completedAt||'';
      const localDay=/Z$|[+-]\d{2}:\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))?hkDate(new Date(date)):date.slice(0,10);
      return work.master===person.person&&localDay===day;
    });
    const skills=person.skills||demo?.skills||'';
    return {...person,area:person.area||demo?.area||'',skills:(Array.isArray(skills)?skills:skills.split(/[、,，/]/)).filter(Boolean),
      load:today.length,status:today.some(work=>active.has(work.status))?'忙碌':'可接單'};
  });
}

export function assignment(t,key=''){
  if(!['TL','CR'].includes(db.role)||t.status!=='待分派')return '';
  if(!dispatchable(t))return '<p class="muted">本次施工安排尚未開放。</p>';
  const roster=candidates();
  return `<section class="panel mobile-assignment" data-assignment>
    ${heading('安排本次工作')}
    <label>搜尋師傅<input type="search" data-assignment-search data-sheet-control placeholder="按姓名或區域搜尋" autocomplete="off"></label>
    <div class="assignment-filters" role="group" aria-label="師傅狀態">
      ${['全部','可接單','忙碌'].map(status=>`<button type="button" data-assignment-filter="${status}" aria-pressed="${status==='全部'}">${status}</button>`).join('')}
    </div>
    <div class="assignment-roster" role="group" aria-label="施工師傅">
      ${roster.map(person=>`<button type="button" class="assignment-card" data-assignment-choice="${esc(person.person)}" data-master-area="${esc(person.area)}" data-master-status="${person.status}" aria-pressed="false">
        <span class="assignment-avatar" aria-hidden="true">${esc(person.person.slice(0,1))}</span>
        <span class="assignment-name"><strong>${esc(person.person)}</strong><small>${esc(person.area||'區域未設定')} · 今日 ${person.load} 單</small></span>
        ${tag(person.status)}<span class="assignment-skills">${person.skills.map(skill=>`<span>${esc(skill)}</span>`).join('')||'技能未設定'}</span>
      </button>`).join('')}
      <p class="muted" data-assignment-empty hidden>沒有符合條件的師傅</p>
    </div>
    <input type="hidden" data-assignment-master><p class="assignment-picked" aria-live="polite" data-assignment-picked hidden></p>
    <label>預約日期及時間<input ${key?'':'id="schedule"'} data-assignment-time type="datetime-local" value="${esc(t.scheduleDate?.replace(' ','T') || t.schedule || '')}"></label>
    <label>派工備註<textarea data-assignment-note maxlength="500" placeholder="如有需要，請填寫現場安排">${esc(t.dispatchNote||'')}</textarea></label>
    <button type="button" class="primary" data-action="dispatch" data-work-branch="${key}">確認派工</button>
  </section>`;
}
export function updateRoster(section){
  const keywords=section.querySelector('[data-assignment-search]').value.trim().toLocaleLowerCase();
  const status=section.querySelector('[data-assignment-filter][aria-pressed=true]').dataset.assignmentFilter;
  const cards=[...section.querySelectorAll('[data-assignment-choice]')];
  cards.forEach(card=>{
    card.hidden=!(status==='全部'||status===card.dataset.masterStatus)||
      ![card.dataset.assignmentChoice,card.dataset.masterArea].some(v=>v.toLocaleLowerCase().includes(keywords));
  });
  section.querySelector('[data-assignment-empty]').hidden=cards.some(card=>!card.hidden);
}
