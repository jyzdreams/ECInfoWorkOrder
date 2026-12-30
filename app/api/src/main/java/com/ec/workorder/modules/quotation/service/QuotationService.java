package com.ec.workorder.modules.quotation.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;
import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.auth.AuthMapper;
import com.ec.workorder.modules.field.entity.WorkOrder;
import com.ec.workorder.modules.field.mapper.WorkOrderMapper;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.quotation.dto.Forms.*;
import com.ec.workorder.modules.quotation.entity.*;
import com.ec.workorder.modules.quotation.mapper.*;
import com.ec.workorder.modules.tender.mapper.TenderMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class QuotationService {
  private final TenderMapper tenders;
  private final QuotationMapper quotes;
  private final RevisionMapper versions;
  private final MaterialRequestMapper requests;
  private final StageMapper stages;
  private final FileLinkMapper links;
  private final StoredFileMapper files;
  private final AuditService audit;
  private final com.ec.workorder.modules.registry.mapper.ContractMapper registry;
  private final com.ec.workorder.modules.notice.service.NoticeService notices;
  private final ReplayService replay;
  private final AuthMapper auth;
  private final com.ec.workorder.modules.field.mapper.DispatchMapper jobs;
  private final ObjectMapper json;

  // [F05] 入口按登录人授权独立显示。
  public Access access(long a) {
    return new Access(
        a,
        auth.granted(a, "quotes.write"),
        auth.granted(a, "calls.read"),
        auth.granted(a, "contracts.write"),
        auth.granted(a, "contracts.read"),
        auth.granted(a, "calls.write"),
        auth.granted(a, "quotes.read"),
        auth.granted(a, "tenders.read"),
        auth.granted(a, "tenders.write"),
        auth.granted(a, "warehouse.read"),
        auth.granted(a, "warehouse.write"),
        auth.granted(a, "dispatch.read"),
        auth.granted(a, "dispatch.write"),
        auth.granted(a, "reports.read"),
        auth.granted(a, "changes.read"),
        auth.granted(a, "changes.write"),
        auth.granted(a, "changes.review"),
        auth.granted(a, "audit.read"),
        auth.granted(a, "finance.read"),
        auth.granted(a, "finance.write"),
        auth.granted(a, "maintenance.read"),
        auth.granted(a, "maintenance.write"),
        auth.granted(a, "dispatch.write") || jobs.role(a, "FINANCE"),
        auth.granted(a, "field.reports"),
        auth.granted(a, "admin.manage"));
  }

  // [F05] 仅返回选约所需字段，不扩展客户档案权限。
  public List<ContractOption> options(String q) {
    return quotes.options(term(q));
  }

  // [F05] 合同与报价检索按字面匹配。
  private String term(String q) {
    return "%" + q.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
  }

  // [F05] 公共池、本人及全部按游标检索。
  public List<Quotation> search(long a, String scope, String status, String q, long before) {
    return quotes.search(a, scope, status, term(q), before);
  }

  // [F06] 查看全部历史及每版确认附件。
  public Detail detail(long id) {
    var row = required(quotes.detail(id));
    var mr =
        requests.selectOne(
            lambdaQuery(MaterialRequest.class).eq(MaterialRequest::getQuotationId, id));
    row.setMrId(mr == null ? null : mr.getId());
    row.setMrNo(mr == null ? null : mr.getMrNo());
    return new Detail(
        row,
        versions
            .selectList(
                lambdaQuery(Revision.class)
                    .eq(Revision::getQuotationId, id)
                    .orderByAsc(Revision::getVersionNo))
            .stream()
            .map(v -> new Version(v, files.attachments(v.getId())))
            .toList(),
        mr == null
            ? List.of()
            : stages
                .selectList(
                    lambdaQuery(Stage.class)
                        .eq(Stage::getMrId, mr.getId())
                        .orderByAsc(Stage::getSeq))
                .stream()
                .map(Stage::getName)
                .toList());
  }

  // [F05] 分流沿用已上锁的来电合同。
  public void fromCall(long a, com.ec.workorder.modules.call.entity.CallEntity call) {
    String type = call.getCallType();
    if (!Set.of("P", "M", "MP", "M+P").contains(Objects.toString(type, "")))
      type = call.getBusinessCategory();
    String category =
        switch (Objects.toString(type, "")) {
          case "M" -> "M";
          case "MP", "M+P" -> "MP";
          default -> "P";
        };
    insert(
        a,
        new Create(call.getContractId(), "CALL", call.getId(), null, null, category),
        call.getDescription());
  }

  // [F05] 来源必须单一，禁止给即场关闭或其他合同的来电补建报价。
  public Quotation create(long a, String key, Create input) {
    return replay.once(
        a,
        "QUOTE_CREATE",
        key,
        input,
        Quotation.class,
        () -> {
          if (quotes.contract(input.contractId()) == null)
            throw new BizException(BAD_REQUEST, "CONTRACT_REQUIRED");
          String source = Objects.requireNonNullElse(input.sourceType(), "DIRECT");
          // [门禁4] 关联标书只能经标书专员入口创建。
          if (input.sourceTenderId() != null
              || source.equals("CALL") != (input.sourceCallId() != null)
              || source.equals("SR") != (input.sourceSrId() != null)
              || source.equals("TENDER") != (input.sourceTenderId() != null))
            throw new BizException(BAD_REQUEST, "INVALID_SOURCE");
          // [F22] 禁止通过普通报价入口将即时单重新入池。
          if (input.sourceSrId() != null
              && !quotes.quotable(input.sourceSrId(), input.contractId()))
            throw new BizException(BAD_REQUEST, "INVALID_SOURCE");
          if (input.sourceCallId() != null
              && !input.contractId().equals(quotes.routed(input.sourceCallId())))
            throw new BizException(BAD_REQUEST, "INVALID_SOURCE");
          return insert(a, input);
        });
  }

  // [F05] 日期加短随机后缀，唯一键兜底。
  private String number(String prefix) {
    return prefix
        + "-"
        + LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE)
        + "-"
        + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
  }

  // 保养周期与合约日期成组维护。
  private void period(Quotation row, Integer months, LocalDate start, LocalDate end) {
    if (months == null && start == null && end == null) return;
    if ("P".equals(row.getCategory())
        || months == null
        || start == null
        || end == null
        || start.isAfter(end)) throw new BizException(BAD_REQUEST, "INVALID_PERIOD");
    row.setServiceEveryMonths(months);
    row.setContractStart(start);
    row.setContractEnd(end);
  }

  private Quotation insert(long a, Create input) {
    return insert(a, input, null);
  }

  private Quotation insert(long a, Create input, String summary) {
    var row = new Quotation();
    if (Boolean.FALSE.equals(registry.enabled(input.contractId())))
      throw new BizException(CONFLICT, "CUSTOMER_DISABLED");
    row.setContractId(input.contractId());
    row.setQuoteNo(number("Q"));
    row.setSourceType(Objects.requireNonNullElse(input.sourceType(), "DIRECT"));
    row.setSourceCallId(input.sourceCallId());
    row.setCallSummary(summary);
    org.springframework.beans.BeanUtils.copyProperties(
        input,
        row,
        "contractId",
        "category",
        "sourceType",
        "sourceCallId",
        "sourceTenderId",
        "sourceSrId",
        "serviceEveryMonths",
        "contractStart",
        "contractEnd");
    row.setSourceSrId(input.sourceSrId());
    row.setSourceTenderId(input.sourceTenderId());
    row.setCategory(Objects.requireNonNullElse(input.category(), "P"));
    period(row, input.serviceEveryMonths(), input.contractStart(), input.contractEnd());
    row.setStatus("OPEN_POOL");
    try {
      quotes.insert(row);
    } catch (org.springframework.dao.DuplicateKeyException ex) {
      throw new BizException(CONFLICT, "QUOTE_EXISTS");
    }
    audit.append(a, "CREATE", "quotations", row.getId(), null, row);
    return row;
  }

  // [F05] 统一处理不存在的报价。
  private Quotation required(Quotation row) {
    if (row == null) throw new BizException(NOT_FOUND, "QUOTE_NOT_FOUND");
    return row;
  }

  public Quotation edit(long a, long id, Terms terms) {
    var row = required(quotes.lock(id));
    check(row, "OPEN_POOL", "IN_PROGRESS");
    if ("IN_PROGRESS".equals(row.getStatus()) && !Objects.equals(row.getOwnerId(), a))
      throw new BizException(FORBIDDEN, "OWNER_ONLY");
    var patch = new Quotation();
    patch.setCategory(row.getCategory());
    org.springframework.beans.BeanUtils.copyProperties(terms, patch);
    period(patch, terms.serviceEveryMonths(), terms.contractStart(), terms.contractEnd());
    return change(a, row, patch, row.getStatus(), "UPDATE");
  }

  // [F05] 锁后双检，只有首位认领者成功。
  public Quotation claim(long a, long id) {
    var row = required(quotes.lock(id));
    if (row.getOwnerId() != null || !"OPEN_POOL".equals(row.getStatus()))
      throw new BizException(CONFLICT, "QUOTE_ALREADY_CLAIMED");
    var patch = new Quotation();
    patch.setOwnerId(a);
    patch.setClaimedAt(LocalDateTime.now());
    return change(a, row, patch, "IN_PROGRESS", "CLAIM");
  }

  // [门禁3] 先检查接手人再判断状态，管理员同样受限。
  private Quotation owned(long a, long id) {
    var row = required(quotes.lock(id));
    if (!Objects.equals(row.getOwnerId(), a)) throw new BizException(FORBIDDEN, "OWNER_ONLY");
    return row;
  }

  // [F06~F08] 终态不可修改。
  private void check(Quotation row, String... allowed) {
    if (!List.of(allowed).contains(row.getStatus()))
      throw new BizException(CONFLICT, "QUOTE_STATE");
  }

  // [F05~F08] 保存状态前后快照。
  private Quotation change(long a, Quotation row, Quotation patch, String status, String action) {
    patch.setId(row.getId());
    patch.setStatus(status);
    quotes.updateById(patch);
    var after = quotes.selectById(row.getId());
    audit.append(a, action, "quotations", row.getId(), row, after);
    return after;
  }

  // [F06] 行折扣和整单折扣均为减免金额。
  private BigDecimal money(BigDecimal n) {
    return Objects.requireNonNullElse(n, BigDecimal.ZERO);
  }

  // [F06] 持父单锁只追加版本，金额由后台重算。
  public Revision add(long a, long id, Add input) {
    var row = owned(a, id);
    check(row, "IN_PROGRESS");
    if (input.serviceEveryMonths() != null
        || input.contractStart() != null
        || input.contractEnd() != null) {
      period(row, input.serviceEveryMonths(), input.contractStart(), input.contractEnd());
      quotes.updateById(row);
    }
    var v = new Revision();
    v.setQuotationId(id);
    v.setCreatedBy(a);
    v.setRemark(input.remark());
    v.setVersionNo(
        1
            + versions
                .selectCount(lambdaQuery(Revision.class).eq(Revision::getQuotationId, id))
                .intValue());
    BigDecimal sum = BigDecimal.ZERO;
    for (var item : input.items()) {
      if (item.itemName() == null || item.itemName().isBlank())
        throw new BizException(BAD_REQUEST, "ITEM_REQUIRED");
      var net =
          item.qty()
              .multiply(item.unitPrice())
              .setScale(2, RoundingMode.HALF_UP)
              .subtract(money(item.discount()));
      if (net.signum() < 0) throw new BizException(BAD_REQUEST, "INVALID_AMOUNT");
      sum = sum.add(net);
    }
    v.setSubtotal(sum);
    v.setDiscount(money(input.discount()));
    v.setTotalAmount(sum.subtract(v.getDiscount()));
    if (v.getTotalAmount().signum() < 0 || sum.compareTo(BigDecimal.TEN.pow(16)) >= 0)
      throw new BizException(BAD_REQUEST, "INVALID_AMOUNT");
    try {
      v.setItemsJson(json.writeValueAsString(input.items()));
    } catch (java.io.IOException ex) {
      throw new IllegalStateException(ex);
    }
    versions.insert(v);
    linkFiles(a, v, input.attachmentFileIds());
    var unknown =
        input.items().stream()
            .filter(
                i ->
                    "MATERIAL".equals(i.itemType())
                        && i.location() != null
                        && (i.skuCode() == null || i.skuCode().isBlank()))
            .map(Item::itemName)
            .distinct()
            .limit(2)
            .toList();
    if (!unknown.isEmpty())
      db.update(
          "insert into"
              + " notifications(recipient_user_id,recipient_role,event_type,title,body,target_module,target_id)"
              + " select u.id,'PUR','UNKNOWN_SKU','待核對新貨品',?,'warehouse',0 from users u join"
              + " user_roles ur on ur.user_id=u.id join roles r on r.id=ur.role_id where u.enabled"
              + " and r.code='PUR'",
          row.getQuoteNo() + " V" + v.getVersionNo() + " · " + String.join(", ", unknown));
    audit.append(a, "VERSION", "quotation_versions", v.getId(), null, v);
    return v;
  }

  private void linkFiles(long a, Revision v, List<Long> ids) {
    if (ids != null)
      for (Long file : new LinkedHashSet<>(ids)) {
        var f = files.selectById(file);
        // [F06] 禁止猜测他人的未绑定附件编号。
        if (f == null || f.getUploadedBy() != a)
          throw new BizException(FORBIDDEN, "INVALID_ATTACHMENT");
        var l = new FileLink();
        l.setEntityType("quotation_versions");
        l.setEntityId(v.getId());
        l.setCategory("CONFIRMATION");
        l.setFileId(file);
        links.insert(l);
      }
  }

  // [F07] 保存客户选定的本单版本。
  public Quotation accept(long a, long id, Accept input) {
    var row = owned(a, id);
    check(row, "IN_PROGRESS");
    var v = versions.selectById(input.versionId());
    if (v == null || v.getQuotationId() != id)
      throw new BizException(BAD_REQUEST, "INVALID_VERSION");
    var patch = new Quotation();
    patch.setAcceptedVersionId(v.getId());
    return change(a, row, patch, "CLIENT_ACCEPTED", "ACCEPT");
  }

  // [门禁3] 本人重试返回首次结果，只能按接受版中单。
  @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
  public Won win(long a, long id, String key, Win input) {
    // [门禁4] 来源不可变，先读来源，再按标书、报价、材料单锁序重查。
    var source = required(quotes.selectById(id)).getSourceTenderId();
    if (source != null && !"WON".equals(tenders.lock(source).getStatus()))
      throw new BizException(CONFLICT, "TENDER_NOT_WON");
    var row = owned(a, id);
    return replay.once(
        a,
        "QUOTE_WIN",
        key,
        List.of(id, input),
        Won.class,
        () -> {
          check(row, "CLIENT_ACCEPTED");
          if (!input.versionId().equals(row.getAcceptedVersionId()))
            throw new BizException(CONFLICT, "INVALID_VERSION");
          var patch = new Quotation();
          patch.setWonVersionId(input.versionId());
          patch.setCustomerAcceptedAt(input.customerAcceptedAt());
          patch.setAcceptanceNote(input.acceptanceNote());
          patch.setCustomerPoNo(input.customerPoNo());
          var version = versions.selectById(input.versionId());
          List<Item> materials;
          try {
            materials =
                Arrays.stream(json.readValue(version.getItemsJson(), Item[].class))
                    .filter(i -> "MATERIAL".equals(i.itemType()))
                    .toList();
          } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException(e);
          }
          if (!materials.isEmpty() && (input.stages() == null || input.stages().isEmpty()))
            throw new BizException(BAD_REQUEST, "STAGES_REQUIRED");
          linkFiles(a, version, input.confirmFileIds());
          change(a, row, patch, "WON", "WIN");
          notices.publish("WIN", id);
          if (Boolean.TRUE.equals(row.getSplitBilling()))
            db.update(
                "insert into"
                    + " notifications(recipient_user_id,recipient_role,event_type,title,body,target_module,target_id)"
                    + " select u.id,'FINANCE','BILLING_SPLIT','中單報價分拆申請',?,'quotes',? from users u"
                    + " join user_roles ur on ur.user_id=u.id join roles r on r.id=ur.role_id where"
                    + " u.enabled and r.code='FINANCE'",
                row.getQuoteNo()
                    + " · HKD "
                    + version.getTotalAmount()
                    + " · "
                    + Objects.toString(row.getContractStart(), "")
                    + " – "
                    + Objects.toString(row.getContractEnd(), ""),
                id);
          if (materials.isEmpty()) {
            ensureOrder(a, row, null);
            return new Won(id, null, null, false);
          }
          var result = material(a, source, id, input.versionId(), input.stages());
          if (!result.reused() || lines.emptyPending(result.mrId()))
            for (var item : materials)
              demand(result.mrId(), item.itemName(), item.model(), item.skuCode(), item.qty());
          ensureOrder(a, row, result.mrId());
          return result;
        });
  }

  private final WorkOrderMapper orders;

  // The quotation and any reused tender MR are already locked by win().
  private void ensureOrder(long actor, Quotation quote, Long mrId) {
    if (mrId != null) {
      var existing = orders.selectOne(lambdaQuery(WorkOrder.class)
          .eq(WorkOrder::getMrId, mrId)
          .isNull(WorkOrder::getParentOrderId)
          .last("FOR UPDATE"));
      if (existing != null) {
        existing.setQuotationId(quote.getId());
        orders.updateById(existing);
        return;
      }
    }
    var order = new WorkOrder();
    order.setContractId(quote.getContractId());
    order.setQuotationId(quote.getId());
    order.setMrId(mrId);
    order.setRegionCode(orders.contractRegion(quote.getContractId()));
    order.setOrderType("M".equals(quote.getCategory()) ? "M" : "P_NORMAL");
    order.setStatus("SCHEDULED");
    order.setCreatedBy(actor);
    order.setOrderNo(number("WO"));
    orders.insert(order);
    audit.append(actor, "ORDER_CREATE", "work_orders", order.getId(), null, order);
  }

  // [F21] 由已上锁、已中标并绑约的标书进入公共池。
  public Quotation fromTender(long actor, long contract, long tender, String category) {
    return insert(actor, new Create(contract, "TENDER", null, null, tender, category));
  }

  // [F19~F21/门禁4] 调用方已锁来源，直申和报价共用唯一 MR 与原计划。
  private final com.ec.workorder.modules.warehouse.mapper.MrLineMapper lines;

  public void demand(long mr, String name, String model, String sku, BigDecimal qty) {
    var stage =
        stages.selectOne(lambdaQuery(Stage.class).eq(Stage::getMrId, mr).eq(Stage::getSeq, 1));
    var line = new com.ec.workorder.modules.warehouse.entity.MrLine();
    line.setMrId(mr);
    line.setStageId(stage.getId());
    line.setItemName(name.strip());
    line.setModel(model);
    var code = sku == null || sku.isBlank() ? model : sku;
    line.setSkuCode(
        code == null || code.isBlank() || code.length() > 80
            ? "TMP-" + UUID.randomUUID()
            : code.strip());
    line.setRequiredQty(qty);
    lines.insert(line);
  }

  public Won material(long actor, Long tender, Long quote, Long version, List<String> plan) {
    var original =
        tender == null
            ? null
            : requests.selectOne(
                lambdaQuery(MaterialRequest.class)
                    .eq(MaterialRequest::getTenderId, tender)
                    .last("FOR UPDATE"));
    var mr = new MaterialRequest();
    if (original == null) {
      mr.setMrNo(number("MR"));
      mr.setTenderId(tender);
      mr.setQuotationId(quote);
      mr.setWonVersionId(version);
      mr.setCreatedBy(actor);
      requests.insert(mr);
      audit.append(actor, "CREATE", "material_requests", mr.getId(), null, mr);
    } else {
      // [门禁4] 第二份报价不能覆盖既有中单版本。
      if (quote != null && original.getQuotationId() != null)
        throw new BizException(CONFLICT, "MR_EXISTS");
      mr = original;
      if (quote != null) {
        var patch = new MaterialRequest();
        patch.setId(original.getId());
        patch.setQuotationId(quote);
        patch.setWonVersionId(version);
        requests.updateById(patch);
        mr = requests.selectById(original.getId());
      }
      audit.append(actor, "REUSE", "material_requests", mr.getId(), original, mr);
    }
    if (stages.selectCount(lambdaQuery(Stage.class).eq(Stage::getMrId, mr.getId())) == 0) {
      int seq = 0;
      for (String name : plan) {
        var stage = new Stage();
        stage.setMrId(mr.getId());
        stage.setSeq(++seq);
        stage.setName(name.strip());
        stages.insert(stage);
      }
    }
    return new Won(mr.getQuotationId(), mr.getId(), mr.getMrNo(), original != null);
  }

  // [F08] 丢单仅归档，不触发备料。
  public Quotation reject(long a, long id, Reject input) {
    var row = owned(a, id);
    check(row, "IN_PROGRESS", "CLIENT_ACCEPTED");
    var patch = new Quotation();
    patch.setRejectReason(input.reason().strip());
    return change(a, row, patch, "LOST_CLOSED", "REJECT");
  }

  private final org.springframework.jdbc.core.JdbcTemplate db;

  public Quotation complete(long a, String key, Complete f) {
    return replay.once(
        a,
        "QUOTE_COMPLETE",
        key,
        f,
        Quotation.class,
        () -> {
          var input = f.quote();
          if (!"DIRECT".equals(Objects.requireNonNullElse(input.sourceType(), "DIRECT"))
              || input.sourceCallId() != null
              || input.sourceTenderId() != null
              || input.sourceSrId() != null
              || input.title() == null
              || input.title().isBlank()
              || f.version().items().stream()
                  .anyMatch(i -> i.location() == null || i.location().isBlank()))
            throw new BizException(BAD_REQUEST, "INVALID_QUOTE");
          if (input.category() != null
              && !"P".equals(input.category())
              && (input.serviceEveryMonths() == null
                  || !Set.of(1, 3, 6, 12).contains(input.serviceEveryMonths())))
            throw new BizException(BAD_REQUEST, "INVALID_PERIOD");
          var customer = tenders.customerOf(input.contractId());
          if (customer == null) throw new BizException(BAD_REQUEST, "CONTRACT_REQUIRED");
          var row = insert(a, input);
          row.setQuoteDate(f.quoteDate());
          row.setReplyDue(f.replyDue());
          row.setSplitBilling(f.splitBilling());
          if (f.inviteTender()) {
            row.setProjectJobNo(number("PJ"));
            row.setEmsdRef(f.emsdRef());
          }
          if (f.generateTender()) {
            if (f.replyDue() == null) throw new BizException(BAD_REQUEST, "DEADLINE_REQUIRED");
            var t = new com.ec.workorder.modules.tender.entity.Tender();
            t.setTenderNo(number("TD"));
            t.setCustomerId(customer);
            t.setContractId(input.contractId());
            t.setCreatedBy(a);
            t.setTitle(input.title());
            t.setTenderCategory(row.getCategory());
            t.setIsGovernment(f.inviteTender());
            t.setDeadlineAt(f.replyDue().atTime(17, 0));
            t.setStatus("PENDING_BID");
            t.setRegionCode(
                db.queryForObject(
                    "select region from customers where id=?", String.class, customer));
            tenders.insert(t);
            audit.append(a, "CREATE", "tenders", t.getId(), null, t);
            row.setSourceTenderId(t.getId());
            row.setSourceType("TENDER");
          }
          quotes.updateById(row);
          claim(a, row.getId());
          add(a, row.getId(), f.version());
          return quotes.detail(row.getId());
        });
  }

  @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
  public Won confirm(long a, long id, String key, Win input) {
    return replay.once(
        a,
        "QUOTE_CONFIRM",
        key,
        List.of(id, input),
        Won.class,
        () -> {
          Long source = required(quotes.selectById(id)).getSourceTenderId();
          if (source != null) tenders.lock(source);
          if (input.customerAcceptedAt() == null
              || input.acceptanceNote() == null
              || input.acceptanceNote().isBlank())
            throw new BizException(BAD_REQUEST, "ACCEPTANCE_REQUIRED");
          if ("IN_PROGRESS".equals(owned(a, id).getStatus()))
            accept(a, id, new Accept(input.versionId()));
          return win(
              a,
              id,
              null,
              new Win(
                  input.versionId(),
                  List.of("施工"),
                  input.customerAcceptedAt(),
                  input.acceptanceNote(),
                  input.customerPoNo(),
                  input.confirmFileIds()));
        });
  }

  public void send(long a, long id, Send f) {
    var row = owned(a, id);
    check(row, "IN_PROGRESS", "CLIENT_ACCEPTED", "WON");
    if (db.update(
            "insert into quotation_send_logs(quotation_id,version_id,channel,recipient,sender_id)"
                + " select quotation_id,id,?,?,? from quotation_versions where id=? and"
                + " quotation_id=?",
            f.channel(),
            f.recipient(),
            a,
            f.versionId(),
            id)
        != 1) throw new BizException(BAD_REQUEST, "INVALID_VERSION");
    audit.append(a, "SEND", "quotations", id, null, f);
  }
}
