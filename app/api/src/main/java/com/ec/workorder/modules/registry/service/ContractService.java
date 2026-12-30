package com.ec.workorder.modules.registry.service;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.registry.dto.*;
import com.ec.workorder.modules.registry.entity.ContractEntity;
import com.ec.workorder.modules.registry.mapper.ContractMapper;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class ContractService {
  private final ContractMapper mapper;
  private final AuditService audit;
  private final CustomerService customers;
  private final CustomerContactService customerContacts;

  // [F02] 合同号、客户名、政府号与历史纸单号四字段共用关键词，先转义 ESCAPE 字符再转义通配符。
  public List<ContractVO> search(String q, long before, boolean includeDisabled) {
    String term = "%" + q.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
    return mapper.search(term, before, includeDisabled);
  }

  // [F02] 读取合同自身的追加式审计记录。
  public List<OperationHistoryVO> history(long id) {
    return mapper.history(id);
  }

  // [F02] 查无合同返回 404。
  ContractEntity lock(long id) {
    var row = mapper.lock(id);
    if (row == null) throw new BizException(NOT_FOUND, "CONTRACT_NOT_FOUND");
    return row;
  }

  // [F02] 新建合同并记录生成的编号。
  public long create(long actor, ContractRequest input) {
    // [F02] 锁定所属客户，一客可有多份合同。
    customers.lock(input.customerId());
    Long contactId =
        selectedContact(actor, input.customerId(), input.contactId(), input.newContact());
    var row =
        new ContractEntity(
            null,
            input.customerId(),
            input.contractNo().strip(),
            input.ecaCode(),
            input.legacyNo(),
            contactId);
    try {
      mapper.insert(row);
    } catch (org.springframework.dao.DuplicateKeyException e) {
      throw new BizException(CONFLICT, "DUPLICATE_CONTRACT_NO");
    }
    audit.append(actor, "CREATE", "contracts", row.getId(), null, row);
    return row.getId();
  }

  public void update(long actor, long id, ContractRequest.Edit input) {
    var before = lock(id);
    Long contactId = before.getContactId();
    if (input.newContact() != null)
      contactId =
          customerContacts.createFromContract(actor, before.getCustomerId(), input.newContact());
    else if (input.contactId() != null) {
      customerContacts.requireOwned(before.getCustomerId(), input.contactId());
      contactId = input.contactId();
    } else if (Boolean.TRUE.equals(input.useDefaultContact())) contactId = null;
    var after =
        new ContractEntity(
            id,
            before.getCustomerId(),
            input.contractNo().strip(),
            input.ecaCode(),
            input.legacyNo(),
            contactId);
    try {
      mapper.updateById(after);
    } catch (org.springframework.dao.DuplicateKeyException e) {
      throw new BizException(CONFLICT, "DUPLICATE_CONTRACT_NO");
    }
    audit.append(actor, "UPDATE", "contracts", id, before, after);
  }

  private Long selectedContact(
      long actor, long customerId, Long contactId, ContractRequest.NewContact newContact) {
    if (newContact != null)
      return customerContacts.createFromContract(actor, customerId, newContact);
    if (contactId != null) {
      customerContacts.requireOwned(customerId, contactId);
      return contactId;
    }
    return null;
  }

  // [F02] 关联业务由外键限制删除，冲突返回 409。
  public void delete(long actor, long id) {
    var before = lock(id);
    try {
      mapper.deleteById(id);
    } catch (DataIntegrityViolationException ex) {
      throw new BizException(CONFLICT, "LINKED_RECORDS");
    }
    audit.append(actor, "DELETE", "contracts", id, before, null);
  }
}
