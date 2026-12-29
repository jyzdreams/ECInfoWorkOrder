package com.ec.workorder.modules.registry.service;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

import com.ec.workorder.common.AuditService;
import com.ec.workorder.common.BizException;
import com.ec.workorder.modules.registry.dto.ContractRequest;
import com.ec.workorder.modules.registry.dto.CustomerContactRequest;
import com.ec.workorder.modules.registry.dto.CustomerContactVO;
import com.ec.workorder.modules.registry.dto.CustomerRequest;
import com.ec.workorder.modules.registry.entity.CustomerContactEntity;
import com.ec.workorder.modules.registry.mapper.CustomerContactMapper;
import com.ec.workorder.modules.registry.mapper.CustomerMapper;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class CustomerContactService {
  private final CustomerContactMapper mapper;
  private final CustomerMapper customers;
  private final AuditService audit;

  public List<CustomerContactVO> list(long customerId) {
    requireCustomer(customerId);
    return mapper.byCustomer(customerId).stream().map(CustomerContactService::vo).toList();
  }

  public List<CustomerContactEntity> all() {
    return mapper.all();
  }

  public long create(long actor, long customerId, CustomerContactRequest input) {
    requireCustomer(customerId);
    var existing = mapper.byCustomer(customerId);
    boolean makeDefault =
        Boolean.TRUE.equals(input.defaultContact())
            || existing.stream().noneMatch(x -> Boolean.TRUE.equals(x.getDefaultContact()));
    if (makeDefault) mapper.clearDefault(customerId);
    var row = entity(customerId, input, makeDefault);
    mapper.insert(row);
    if (makeDefault) syncProfile(customerId);
    audit.append(actor, "CREATE", "customer_contacts", row.getId(), null, row);
    return row.getId();
  }

  public void update(long actor, long customerId, long id, CustomerContactRequest input) {
    requireCustomer(customerId);
    var before = requireOwned(customerId, id);
    boolean makeDefault = Boolean.TRUE.equals(input.defaultContact());
    if (makeDefault) mapper.clearDefaultExcept(customerId, id);
    var after = entity(customerId, input, makeDefault);
    after.setId(id);
    mapper.updateById(after);
    if (Boolean.TRUE.equals(before.getDefaultContact()) || makeDefault) syncProfile(customerId);
    audit.append(actor, "UPDATE", "customer_contacts", id, before, after);
  }

  public void delete(long actor, long customerId, long id) {
    requireCustomer(customerId);
    var before = requireOwned(customerId, id);
    mapper.deleteById(id);
    if (Boolean.TRUE.equals(before.getDefaultContact())) {
      var next = mapper.byCustomer(customerId).stream().findFirst().orElse(null);
      if (next != null) {
        next.setDefaultContact(true);
        mapper.updateById(next);
      }
      syncProfile(customerId);
    }
    audit.append(actor, "DELETE", "customer_contacts", id, before, null);
  }

  public CustomerContactEntity requireOwned(long customerId, long id) {
    var row = mapper.find(id);
    if (row == null || !row.getCustomerId().equals(customerId))
      throw new BizException(NOT_FOUND, "CUSTOMER_CONTACT_NOT_FOUND");
    return row;
  }

  public long createFromContract(long actor, long customerId, ContractRequest.NewContact input) {
    var request =
        new CustomerContactRequest(
            input.name(),
            input.phone(),
            input.whatsapp(),
            input.email(),
            input.position(),
            input.notes(),
            false);
    return create(actor, customerId, request);
  }

  public void syncFromCustomer(long customerId, CustomerRequest input) {
    var existing = mapper.byCustomer(customerId);
    CustomerRequest.Contact primary =
        input.contactsJson() == null
            ? null
            : input.contactsJson().stream()
                .filter(CustomerRequest.Contact::primary)
                .findFirst()
                .orElse(null);
    CustomerContactEntity defaultRow =
        primary != null && primary.id() != null
            ? existing.stream()
                .filter(x -> x.getId().equals(primary.id()))
                .findFirst()
                .orElseGet(
                    () ->
                        existing.stream()
                            .filter(x -> Boolean.TRUE.equals(x.getDefaultContact()))
                            .findFirst()
                            .orElse(null))
            : existing.stream()
                .filter(x -> Boolean.TRUE.equals(x.getDefaultContact()))
                .findFirst()
                .orElse(null);
    String contact = primary == null ? input.contact() : first(primary.name(), input.contact());
    String phone = primary == null ? input.phone() : first(primary.phone(), input.phone());
    String whatsapp =
        primary == null ? input.whatsapp() : first(primary.whatsapp(), input.whatsapp());
    String email = primary == null ? input.email() : first(primary.email(), input.email());
    boolean hasDefault = hasValue(contact, phone, whatsapp, email);
    Set<Long> retained = new HashSet<>();
    if (hasDefault) {
      var row = defaultRow == null ? new CustomerContactEntity() : defaultRow;
      row.setCustomerId(customerId);
      row.setName(contact);
      row.setPhone(phone);
      row.setWhatsapp(whatsapp);
      row.setEmail(email);
      if (primary != null) {
        row.setPosition(primary.position());
        row.setNotes(primary.notes());
      }
      row.setDefaultContact(true);
      mapper.clearDefault(customerId);
      if (row.getId() == null) mapper.insert(row);
      else mapper.updateById(row);
      retained.add(row.getId());
    } else if (defaultRow != null) {
      mapper.deleteById(defaultRow.getId());
    }

    if (input.contactsJson() != null) {
      for (var item : input.contactsJson()) {
        if (item.primary()) continue;
        var row = item.id() == null ? new CustomerContactEntity() : requireOwned(customerId, item.id());
        row.setCustomerId(customerId);
        row.setName(item.name());
        row.setPosition(item.position());
        row.setPhone(item.phone());
        row.setWhatsapp(item.whatsapp());
        row.setEmail(item.email());
        row.setNotes(item.notes());
        row.setDefaultContact(false);
        if (row.getId() == null) mapper.insert(row);
        else mapper.updateById(row);
        retained.add(row.getId());
      }
      for (var row : existing)
        if (!Boolean.TRUE.equals(row.getDefaultContact()) && !retained.contains(row.getId()))
          mapper.deleteById(row.getId());
    }
  }

  private void requireCustomer(long customerId) {
    if (customers.selectById(customerId) == null)
      throw new BizException(NOT_FOUND, "CUSTOMER_NOT_FOUND");
  }

  private void syncProfile(long customerId) {
    var row =
        mapper.byCustomer(customerId).stream()
            .filter(x -> Boolean.TRUE.equals(x.getDefaultContact()))
            .findFirst()
            .orElse(null);
    customers.syncContactProfile(
        customerId,
        row == null ? null : row.getName(),
        row == null ? null : row.getPhone(),
        row == null ? null : row.getWhatsapp(),
        row == null ? null : row.getEmail());
  }

  private static String first(String preferred, String fallback) {
    return preferred == null ? fallback : preferred;
  }

  private static boolean hasValue(String... values) {
    for (String value : values) if (value != null && !value.isBlank()) return true;
    return false;
  }

  private static CustomerContactEntity entity(
      long customerId, CustomerContactRequest input, boolean makeDefault) {
    var row = new CustomerContactEntity();
    row.setCustomerId(customerId);
    row.setName(input.name().strip());
    row.setPhone(input.phone());
    row.setWhatsapp(input.whatsapp());
    row.setEmail(input.email());
    row.setPosition(input.position());
    row.setNotes(input.notes());
    row.setDefaultContact(makeDefault);
    return row;
  }

  private static CustomerContactVO vo(CustomerContactEntity row) {
    return new CustomerContactVO(
        row.getId(),
        row.getCustomerId(),
        row.getName(),
        row.getPhone(),
        row.getWhatsapp(),
        row.getEmail(),
        row.getPosition(),
        row.getNotes(),
        Boolean.TRUE.equals(row.getDefaultContact()));
  }
}
