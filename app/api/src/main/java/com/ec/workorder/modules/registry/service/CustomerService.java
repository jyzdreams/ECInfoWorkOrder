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
  private final com.fasterxml.jackson.databind.ObjectMapper json;

  private com.fasterxml.jackson.databind.JsonNode array(String raw) {
    try {
      return raw == null ? json.createArrayNode() : json.readTree(raw);
    } catch (java.io.IOException ex) {
      throw new IllegalStateException(ex);
    }
  }

  private CustomerEntity build(Long id, CustomerRequest f) {
    var row = new CustomerEntity();
    row.setId(id);
    row.setName(f.name());
    row.setContact(f.contact());
    row.setPhone(f.phone());
    row.setAddress(f.address());
    row.setNameEn(f.nameEn());
    row.setCustomerType(f.customerType());
    row.setRegion(f.region());
    row.setGrade(f.grade());
    row.setEnabled(f.enabled());
    row.setAccountingContact(f.accountingContact());
    row.setJNumber(f.jNumber());
    if (f.contactsJson() != null) {
      var defaults = f.contactsJson().stream().filter(CustomerRequest.Contact::primary).toList();
      if (defaults.size() > 1) throw new BizException(BAD_REQUEST, "MULTIPLE_DEFAULTS");
      if (!defaults.isEmpty()) {
        row.setContact(defaults.get(0).name());
        row.setPhone(defaults.get(0).phone());
      }
      row.setContactsJson(json.valueToTree(f.contactsJson()).toString());
    }
    if (f.addressesJson() != null) {
      if (f.addressesJson().stream()
          .anyMatch(a -> a.noPhoto() && (a.reason() == null || a.reason().isBlank())))
        throw new BizException(BAD_REQUEST, "PHOTO_REASON");
      if ((f.address() == null || f.address().isBlank()) && !f.addressesJson().isEmpty())
        row.setAddress(f.addressesJson().get(0).address());
      row.setAddressesJson(json.valueToTree(f.addressesJson()).toString());
    }
    return row;
  }

  private final AuditService audit;

  // [F01] 允许重名，按自增编号倒序展示客户。
  public List<CustomerVO> list() {
    return mapper.selectList(new QueryWrapper<CustomerEntity>().orderByDesc("id")).stream()
        .map(
            c ->
                new CustomerVO(
                    c.getId(),
                    c.getName(),
                    c.getContact(),
                    c.getPhone(),
                    c.getAddress(),
                    c.getNameEn(),
                    c.getCustomerType(),
                    c.getRegion(),
                    c.getGrade(),
                    c.getEnabled(),
                    c.getAccountingContact(),
                    c.getJNumber(),
                    array(c.getContactsJson()),
                    array(c.getAddressesJson())))
        .toList();
  }

  // [F01] 全量更新，允许将可选信息清空。
  public void update(long actor, long id, CustomerRequest input) {
    var before = lock(id);
    var after = build(id, input);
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
    var row = build(null, input);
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
