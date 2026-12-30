package com.ec.workorder.modules.registry.service;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.registry.dto.*;
import com.ec.workorder.modules.registry.entity.ContractEntity;
import com.ec.workorder.modules.registry.entity.CustomerContactEntity;
import com.ec.workorder.modules.registry.entity.CustomerEntity;
import com.ec.workorder.modules.registry.mapper.ContractMapper;
import com.ec.workorder.modules.registry.mapper.CustomerMapper;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class CustomerService {
  private final CustomerMapper mapper;
  private final ContractMapper contracts;
  private final CustomerContactService customerContacts;

  public List<String> finance() {
    return mapper.finance();
  }

  public List<String> regions() {
    return mapper.regions();
  }

  public record Created(long id, String contract_no) {}

  public Created createWithContract(long actor, CustomerRequest f) {
    String region = f.region() == null ? "" : f.region().strip();
    String area =
        region.matches("[1-8][區区]") ? region.substring(0, 1) : normalize(f.contractAreaCode());
    if (region.isEmpty()
        || area == null
        || !area.matches("[A-Z0-9-]+")
        || f.businessCategory() == null) throw new BizException(BAD_REQUEST, "INVALID_PREFIX");
    String year =
        java.time.LocalDate.now(java.time.ZoneId.of("Asia/Hong_Kong"))
            .format(java.time.format.DateTimeFormatter.ofPattern("yy", Locale.ROOT));
    mapper.lockYear(year);
    mapper.advance(year);
    int seq = mapper.sequence(year);
    if (seq > 99999) throw new BizException(CONFLICT, "NUMBER_LIMIT");
    String number =
        area
            + ("M".equals(f.businessCategory()) ? "M" : "P")
            + year
            + String.format(Locale.ROOT, "%05d", seq);
    long id = create(actor, f);
    var contract = new ContractEntity(null, id, number, f.govPrefix(), null);
    contracts.insert(contract);
    audit.append(actor, "CREATE", "contracts", contract.getId(), null, contract);
    return new Created(id, number);
  }

  private static String normalize(String code) {
    return code == null ? null : code.replaceAll("(?U)\\s", "").toUpperCase(Locale.ROOT);
  }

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
    row.setBusinessCategory(f.businessCategory());
    row.setPeachtreeId(f.peachtreeId());
    row.setGovPrefix(f.govPrefix());
    row.setGovContractNo(f.govContractNo());
    row.setBuildingAddress(f.buildingAddress());
    row.setWhatsapp(f.whatsapp());
    row.setEmail(f.email());
    row.setContractAreaCode(normalize(f.contractAreaCode()));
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
        row.setWhatsapp(defaults.get(0).whatsapp());
        row.setEmail(defaults.get(0).email());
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
    var contactRows =
        customerContacts.all().stream()
            .collect(java.util.stream.Collectors.groupingBy(CustomerContactEntity::getCustomerId));
    return mapper.directory().stream()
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
                    contactJson(contactRows.getOrDefault(c.getId(), List.of())),
                    array(c.getAddressesJson()),
                    c.getBusinessCategory(),
                    c.getPeachtreeId(),
                    c.getGovPrefix(),
                    c.getGovContractNo(),
                    c.getBuildingAddress(),
                    c.getWhatsapp(),
                    c.getEmail(),
                    c.getContractAreaCode(),
                    c.getCreatedBy(),
                    c.getCreatedAt(),
                    c.getCreatedByName(),
                    c.getPrimaryContractNo()))
        .toList();
  }

  // [F01] 读取客户自身的追加式审计记录。
  public List<OperationHistoryVO> history(long id) {
    return mapper.history(id);
  }

  public List<CustomerPickerVO> picker(String query) {
    return mapper.picker(query == null ? "" : query.strip());
  }

  // [F01] 全量更新，允许将可选信息清空。
  public void update(long actor, long id, CustomerRequest input) {
    var before = lock(id);
    var after = build(id, input);
    mapper.updateById(after);
    customerContacts.syncFromCustomer(id, input);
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
    row.setCreatedBy(actor);
    mapper.insert(row);
    customerContacts.syncFromCustomer(row.getId(), input);
    audit.append(actor, "CREATE", "customers", row.getId(), null, row);
    return row.getId();
  }

  // [F01] 关联业务由外键限制删除，冲突返回 409。
  public void delete(long actor, long id) {
    var before = lock(id);
    try {
      for (var contract : contracts.owned(id)) {
        contracts.deleteById(contract.getId());
        audit.append(actor, "DELETE", "contracts", contract.getId(), contract, null);
      }
      mapper.deleteById(id);
    } catch (DataIntegrityViolationException ex) {
      throw new BizException(CONFLICT, "LINKED_RECORDS");
    }
    audit.append(actor, "DELETE", "customers", id, before, null);
  }

  private com.fasterxml.jackson.databind.JsonNode contactJson(List<CustomerContactEntity> rows) {
    var result = json.createArrayNode();
    for (var row : rows) {
      var item = json.createObjectNode();
      item.put("id", row.getId());
      if (row.getName() != null) item.put("name", row.getName());
      else item.putNull("name");
      if (row.getPosition() != null) item.put("position", row.getPosition());
      else item.putNull("position");
      if (row.getPhone() != null) item.put("phone", row.getPhone());
      else item.putNull("phone");
      if (row.getWhatsapp() != null) item.put("whatsapp", row.getWhatsapp());
      else item.putNull("whatsapp");
      if (row.getEmail() != null) item.put("email", row.getEmail());
      else item.putNull("email");
      if (row.getNotes() != null) item.put("notes", row.getNotes());
      else item.putNull("notes");
      item.put("primary", Boolean.TRUE.equals(row.getDefaultContact()));
      item.put("default_contact", Boolean.TRUE.equals(row.getDefaultContact()));
      result.add(item);
    }
    return result;
  }
}
