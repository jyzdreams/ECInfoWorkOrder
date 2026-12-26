package com.ec.workorder.modules.registry.service;

import static org.springframework.http.HttpStatus.*;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.ec.workorder.common.*;
import com.ec.workorder.modules.registry.dto.*;
import com.ec.workorder.modules.registry.entity.CustomerEntity;
import com.ec.workorder.modules.registry.mapper.CustomerMapper;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class CustomerService {
  private final CustomerMapper mapper;
  private final AuditService audit;

  // [F01] 允许重名，按自增编号倒序展示客户。
  public List<CustomerVO> list() {
    return mapper.selectList(new QueryWrapper<CustomerEntity>().orderByDesc("id")).stream()
        .map(
            c ->
                new CustomerVO(
                    c.getId(), c.getName(), c.getContact(), c.getPhone(), c.getAddress()))
        .toList();
  }

  // [F01] 全量更新，允许将可选信息清空。
  public void update(long actor, long id, CustomerRequest input) {
    var before = lock(id);
    var after =
        new CustomerEntity(id, input.name(), input.contact(), input.phone(), input.address());
    mapper.updateById(after);
    audit.append(actor, "UPDATE", "customers", id, before, after);
  }

  // [F01] 查无客户返回 404。
  CustomerEntity lock(long id) {
    var row = mapper.lock(id);
    if (row == null) throw new BizException(NOT_FOUND, "CUSTOMER_NOT_FOUND");
    return row;
  }

  // [F01] 新建客户并记录生成的编号。
  public long create(long actor, CustomerRequest input) {
    // [F01] 不按客户名称去重。
    var row =
        new CustomerEntity(null, input.name(), input.contact(), input.phone(), input.address());
    mapper.insert(row);
    audit.append(actor, "CREATE", "customers", row.getId(), null, row);
    return row.getId();
  }

  // [F01] 关联业务由外键限制删除，冲突返回 409。
  public void delete(long actor, long id) {
    var before = lock(id);
    try {
      mapper.deleteById(id);
    } catch (DataIntegrityViolationException ex) {
      throw new BizException(CONFLICT, "LINKED_RECORDS");
    }
    audit.append(actor, "DELETE", "customers", id, before, null);
  }
}
