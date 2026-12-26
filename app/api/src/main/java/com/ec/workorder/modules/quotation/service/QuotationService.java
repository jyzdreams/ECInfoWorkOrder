package com.ec.workorder.modules.quotation.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;
import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.auth.AuthMapper;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.quotation.dto.Forms.*;
import com.ec.workorder.modules.quotation.entity.*;
import com.ec.workorder.modules.quotation.mapper.*;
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
  private final QuotationMapper quotes;
  private final RevisionMapper versions;
  private final MaterialRequestMapper requests;
  private final StageMapper stages;
  private final FileLinkMapper links;
  private final StoredFileMapper files;
  private final AuditService audit;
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
        auth.granted(a, "calls.write"),
        auth.granted(a, "quotes.read"),
        auth.granted(a, "warehouse.read"),
        auth.granted(a, "warehouse.write"),
        auth.granted(a, "dispatch.read"),
        auth.granted(a, "dispatch.write"),
        auth.granted(a, "dispatch.write") || jobs.role(a, "FINANCE"));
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
    var row = required(quotes.selectById(id));
    var mr =
        requests.selectOne(
            lambdaQuery(MaterialRequest.class).eq(MaterialRequest::getQuotationId, id));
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
  public void fromCall(long a, long contract, long call) {
    insert(a, new Create(contract, "CALL", call, null, null, "P"));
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
          if (source.equals("CALL") != (input.sourceCallId() != null)
              || source.equals("SR") != (input.sourceSrId() != null)
              || source.equals("TENDER") != (input.sourceTenderId() != null))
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

  // [F05] 所有来源统一入池。
  private Quotation insert(long a, Create input) {
    var row = new Quotation();
    row.setContractId(input.contractId());
    row.setQuoteNo(number("Q"));
    row.setSourceType(Objects.requireNonNullElse(input.sourceType(), "DIRECT"));
    row.setSourceCallId(input.sourceCallId());
    row.setSourceSrId(input.sourceSrId());
    row.setSourceTenderId(input.sourceTenderId());
    row.setCategory(Objects.requireNonNullElse(input.category(), "P"));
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
    if (input.attachmentFileIds() != null)
      for (Long file : new LinkedHashSet<>(input.attachmentFileIds())) {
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
    audit.append(a, "VERSION", "quotation_versions", v.getId(), null, v);
    return v;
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
  public Won win(long a, long id, String key, Win input) {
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
          change(a, row, patch, "WON", "WIN");
          var mr = new MaterialRequest();
          mr.setMrNo(number("MR"));
          mr.setQuotationId(id);
          mr.setWonVersionId(input.versionId());
          mr.setCreatedBy(a);
          requests.insert(mr);
          int seq = 0;
          for (String name : input.stages()) {
            var s = new Stage();
            s.setMrId(mr.getId());
            s.setSeq(++seq);
            s.setName(name.strip());
            stages.insert(s);
          }
          audit.append(a, "CREATE", "material_requests", mr.getId(), null, mr);
          return new Won(id, mr.getId(), mr.getMrNo());
        });
  }

  // [F08] 丢单仅归档，不触发备料。
  public Quotation reject(long a, long id, Reject input) {
    var row = owned(a, id);
    check(row, "IN_PROGRESS", "CLIENT_ACCEPTED");
    var patch = new Quotation();
    patch.setRejectReason(input.reason().strip());
    return change(a, row, patch, "LOST_CLOSED", "REJECT");
  }
}
