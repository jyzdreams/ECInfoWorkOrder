(() => {
  const key = "ecinfo_notices_v1";
  const readKey = "ecinfo_notice_reads_v1";
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch { return fallback; }
  };
  const all = () => read(key, []);
  function add(fields) {
    const notices = all();
    const existing = fields.eventKey && notices.find(item =>
      item.eventKey === fields.eventKey && item.receiverRole === fields.receiverRole &&
      (item.receiverId || "ALL") === (fields.receiverId || "ALL"));
    if (existing) return existing;
    const notice = {
      id: "NOTI-" + (globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2)),
      module:"system",level:"info",receiverId:"ALL",receiverRole:"ALL",isRead:false,
      createdAt:new Date().toISOString(),...fields
    };
    localStorage.setItem(key, JSON.stringify([notice,...notices].slice(0,1000)));
    return notice;
  }
  function mark(person, ids) {
    const reads = read(readKey, {});
    reads[person] = [...new Set([...(reads[person] || []),...ids])];
    localStorage.setItem(readKey, JSON.stringify(reads));
  }
  function mobileCompleted(ticket, {reportKind, reportNo, branchKey, completedAt}) {
    const users = read("ecinfo_users", []);
    const supervisors = users.filter(user => user.role === "TL" && /^啓用$|^啟用$/.test(user.status));
    const supervisor = supervisors.find(user => user.name === ticket.tl)
      || supervisors.find(user => user.area && user.area === ticket.area);
    const common = {
      module:"ticket",level:"action",title:branchKey ? "組合單支線已完工" : "手機工單已完工",
      content:ticket.id,subContent:[ticket.customer,[reportKind,reportNo].filter(Boolean).join(" "),completedAt].filter(Boolean).join(" · "),
      targetId:ticket.id, eventKey:["mobile-completion",ticket.id,branchKey || reportKind,completedAt].join(":")
    };
    add({...common,targetPage:"workorder",receiverRole:"TEAM_LEADER",receiverId:supervisor?.id || "ALL"});
    add({...common,targetPage:"finance",targetKind:"mobile-ticket",receiverRole:"FINANCE"});
  }
  globalThis.ecNoticeStore = { key, readKey, all, add, mark, readIds:person => read(readKey,{})[person] || [],
    remove:id => localStorage.setItem(key,JSON.stringify(all().filter(item => item.id!==id))), mobileCompleted };
})();
