package com.ec.workorder.modules.maintenance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.maintenance.entity.Visit;
import org.apache.ibatis.annotations.*;

@Mapper
public interface VisitMapper extends BaseMapper<Visit> {
  @Select("select * from plan_visits where id=#{id} for update")
  Visit lock(long id);

  @Select("select count(*) from plan_visits where plan_id=#{id} and service_report_id is not null")
  int completed(long id);
}
