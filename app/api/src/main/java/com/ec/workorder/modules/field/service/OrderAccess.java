package com.ec.workorder.modules.field.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;

import com.ec.workorder.modules.field.entity.Dispatch;
import com.ec.workorder.modules.field.mapper.DispatchMapper;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
public class OrderAccess {
  private final DispatchMapper jobs;

  // [F16~F18] 摘要和文件共用工单可见范围
  public boolean readable(long actor, long id) {
    return jobs.role(actor, "BOSS")
        || jobs.role(actor, "CR")
        || jobs.role(actor, "ADMIN")
        || (jobs.role(actor, "TECHNICIAN")
            ? jobs.selectCount(
                    lambdaQuery(Dispatch.class)
                        .eq(Dispatch::getOrderId, id)
                        .eq(Dispatch::getTechnicianId, actor)
                        .ne(Dispatch::getStatus, "CANCELLED"))
                > 0
            : jobs.role(actor, "SUPERVISOR")
                ? jobs.visible(actor, id)
                : jobs.role(actor, "FINANCE"));
  }

  // [F16~F18] 只允许已参与现场工作的师傅签交和报销
  public boolean assigned(long actor, long id) {
    return jobs.selectCount(
            lambdaQuery(Dispatch.class)
                .eq(Dispatch::getOrderId, id)
                .eq(Dispatch::getTechnicianId, actor)
                .in(Dispatch::getStatus, "STARTED", "SUBMITTED"))
        > 0;
  }
}
