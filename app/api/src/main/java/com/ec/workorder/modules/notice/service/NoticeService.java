package com.ec.workorder.modules.notice.service;

import com.ec.workorder.modules.notice.dto.NoticeForms.*;
import com.ec.workorder.modules.notice.mapper.NoticeMapper;
import java.util.List;
import org.springframework.transaction.annotation.*;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
public class NoticeService {
  private final NoticeMapper mapper;

  // [PR13] 调用点位于业务事务和幂等回放内部，回滚不发通知。
  @Transactional(propagation = Propagation.MANDATORY)
  public void publish(String action, long id) {
    switch (action) {
      case "ROUTE" -> mapper.route(id);
      case "TENDER_WON", "TENDER_QUOTE" -> mapper.tender(action, id);
      case "WIN" -> mapper.win(id);
      case "RELEASE" -> mapper.release(id);
      case "CHANGE_REQUEST" -> mapper.change(id);
    }
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void completed(String action, long order) {
    mapper.completed(action, order);
  }

  public Inbox list(long actor) {
    var rows = mapper.list(actor);
    return new Inbox(rows, rows.stream().filter(n -> !n.isRead()).count());
  }

  public void read(long actor, Long id) {
    mapper.read(actor, id);
  }

  public Profile profile(long actor) {
    return mapper.profile(actor);
  }

  public List<Link> related(long actor, long id) {
    return mapper.related(id, jobs.scope(actor));
  }

  public Link summary(long actor, String module, long id) {
    return mapper.summary(module, id, jobs.scope(actor));
  }

  private final com.ec.workorder.modules.auth.AuthMapper auth;
  private final com.ec.workorder.modules.field.mapper.DispatchMapper jobs;

  public String number(long actor, String module, long id) {
    boolean allowed =
        switch (module) {
          case "calls", "quotes" -> true;
          case "tenders" -> auth.granted(actor, "tenders.read");
          case "warehouse" -> auth.granted(actor, "warehouse.read");
          case "dispatch" -> auth.granted(actor, "dispatch.read") && jobs.visible(actor, id);
          case "finance" -> auth.granted(actor, "finance.read");
          default -> false;
        };
    return allowed ? mapper.number(module, id, jobs.scope(actor)) : null;
  }

  public Long downstream(long actor, long id) {
    if (!auth.granted(actor, "dispatch.read")) return null;
    var job = mapper.job(id);
    return job != null && jobs.visible(actor, job) ? job : null;
  }

  public Long quote(long id) {
    return mapper.quote(id);
  }
}
