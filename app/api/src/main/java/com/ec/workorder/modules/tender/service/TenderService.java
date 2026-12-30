package com.ec.workorder.modules.tender.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;
import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.quotation.dto.Forms.Won;
import com.ec.workorder.modules.quotation.entity.*;
import com.ec.workorder.modules.quotation.mapper.MaterialRequestMapper;
import com.ec.workorder.modules.quotation.service.QuotationService;
import com.ec.workorder.modules.tender.dto.TenderForms.*;
import com.ec.workorder.modules.tender.entity.Tender;
import com.ec.workorder.modules.tender.mapper.TenderMapper;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class TenderService {
  private final com.ec.workorder.modules.notice.service.NoticeService notices;
  private final com.ec.workorder.modules.quotation.mapper.StoredFileMapper files;

  private void attach(long actor, long id, List<Long> ids) {
    if (ids != null)
      for (long file : new LinkedHashSet<>(ids))
        if (files.linkTender(actor, id, file) != 1)
          throw new BizException(FORBIDDEN, "INVALID_ATTACHMENT");
  }

  private final TenderMapper mapper;
  private final MaterialRequestMapper requests;
  private final QuotationService quotes;
  private final ReplayService replay;
  private final AuditService audit;
  private static final ZoneId HK = ZoneId.of("Asia/Hong_Kong");

  // [F19] 仅提供选项所需编号和名称。
  public List<Option> owners() {
    return mapper.owners();
  }

  private Long owner(Long id) {
    if (id != null && owners().stream().noneMatch(o -> o.id() == id))
      throw new BizException(BAD_REQUEST, "INVALID_OWNER");
    return id;
  }

  public List<Option> options(Long customer, String q) {
    return customer == null ? mapper.customers(q) : mapper.contracts(customer, q);
  }

  // [F19] 按主键倒序翻页。
  public List<Tender> list(String status, String q, long before) {
    return mapper.search(status, q.strip(), before);
  }

  // [F19] 统一处理不存在的标书。
  private Tender required(Tender row) {
    if (row == null) throw new BizException(NOT_FOUND, "TENDER_NOT_FOUND");
    return row;
  }

  // [F21] 查询唯一材料单、阶段和关联报价。
  public Detail detail(long id) {
    var row = required(mapper.view(id));
    var mr =
        requests.selectOne(lambdaQuery(MaterialRequest.class).eq(MaterialRequest::getTenderId, id));
    return new Detail(
        row,
        mapper.quotes(id),
        mr == null ? null : mr.getId(),
        mr == null ? List.of() : mapper.phases(mr.getId()),
        mr != null && mapper.reused(mr.getId()));
  }

  // [F19] 已选合同必须属于同一客户。
  private void validate(Long customer, Long contract) {
    if (contract != null && !customer.equals(mapper.customerOf(contract)))
      throw new BizException(BAD_REQUEST, "INVALID_CONTRACT");
  }

  // [F19] 允许非政府项目及未绑合同立项。
  public Tender create(long actor, Create f) {
    if (mapper.customer(f.customerId()) == null)
      throw new BizException(BAD_REQUEST, "INVALID_CUSTOMER");
    validate(f.customerId(), f.contractId());
    var row = new Tender();
    row.setTenderNo(
        "TD-"
            + LocalDate.now(HK).format(DateTimeFormatter.BASIC_ISO_DATE)
            + "-"
            + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
    row.setCreatedBy(actor);
    row.setOwnerId(owner(f.ownerUserId()));
    row.setTenderAmount(f.tenderAmount());
    row.setTenderCategory(f.tenderCategory());
    row.setTenderSource(f.tenderSource());
    row.setReplyMethod(f.replyMethod());
    row.setReceivedDate(f.receivedDate());
    row.setBidDate(f.bidDate());
    row.setRevealDate(f.revealDate());
    row.setCompetitorCount(f.competitorCount());
    row.setProjectDescription(f.projectDescription());
    row.setRegionCode(f.regionCode());
    row.setRemark(f.remark());
    row.setSubmissionNote(f.submissionNote());
    row.setCustomerId(f.customerId());
    row.setContractId(f.contractId());
    row.setTitle(f.title().strip());
    row.setIsGovernment(f.isGovernment() || mapper.government(f.customerId()));
    row.setDeadlineAt(f.deadlineAt());
    row.setStatus("PENDING_BID");
    mapper.insert(row);
    attach(actor, row.getId(), f.fileIds());
    audit.append(actor, "CREATE", "tenders", row.getId(), null, row);
    return row;
  }

  // [F19~F21] 部分更新并记录快照。
  private Tender save(long actor, Tender before, Tender patch, String action) {
    patch.setId(before.getId());
    mapper.updateById(patch);
    return audited(actor, before, action);
  }

  private Tender audited(long actor, Tender before, String action) {
    var after = mapper.selectById(before.getId());
    audit.append(actor, action, "tenders", before.getId(), before, after);
    return after;
  }

  // [F19] 锁前校验合同归属，锁后禁止改绑已有合同。
  public Tender edit(long actor, long id, Edit f) {
    validate(required(mapper.selectById(id)).getCustomerId(), f.contractId());
    var row = required(mapper.lock(id));
    if (!Set.of("PENDING_BID", "SUBMITTED", "WON").contains(row.getStatus())
        || row.getContractId() != null
            && f.contractId() != null
            && !row.getContractId().equals(f.contractId()))
      throw new BizException(CONFLICT, "TENDER_STATE");
    if (f.title() != null && f.title().isBlank()
        || f.title() == null
            && f.contractId() == null
            && f.deadlineAt() == null
            && f.isGovernment() == null
            && f.submissionNote() == null
            && f.tenderAmount() == null
            && f.ownerUserId() == null
            && f.tenderCategory() == null
            && f.tenderSource() == null
            && f.replyMethod() == null
            && f.receivedDate() == null
            && f.bidDate() == null
            && f.revealDate() == null && f.competitorCount() == null
            && !f.clearRevealDate() && !f.clearCompetitorCount()
            && f.projectDescription() == null
            && f.regionCode() == null
            && f.remark() == null
            && (f.fileIds() == null || f.fileIds().isEmpty())
            && !f.clearOwner()
            && !f.clearAmount()) throw new BizException(BAD_REQUEST, "INVALID_EDIT");
    var patch = new Tender();
    attach(actor, id, f.fileIds());
    patch.setContractId(f.contractId());
    if (f.clearOwner() || f.clearAmount())
      mapper.assign(
          id,
          f.clearOwner() ? null : row.getOwnerId(),
          f.clearAmount() ? null : row.getTenderAmount());
    patch.setOwnerId(owner(f.ownerUserId()));
    patch.setTenderAmount(f.tenderAmount());
    patch.setTenderCategory(f.tenderCategory());
    patch.setTenderSource(f.tenderSource());
    patch.setReplyMethod(f.replyMethod());
    patch.setReceivedDate(f.receivedDate());
    patch.setBidDate(f.bidDate());
    if (!f.clearRevealDate()) patch.setRevealDate(f.revealDate());
    if (!f.clearCompetitorCount()) patch.setCompetitorCount(f.competitorCount());
    patch.setProjectDescription(f.projectDescription());
    patch.setRegionCode(f.regionCode());
    patch.setRemark(f.remark());
    patch.setSubmissionNote(f.submissionNote());
    patch.setTitle(f.title() == null ? null : f.title().strip());
    patch.setDeadlineAt(f.deadlineAt());
    patch.setIsGovernment(f.isGovernment());
    patch.setId(id);
    mapper.updateDetails(patch, f.clearRevealDate(), f.clearCompetitorCount());
    return audited(actor, row, "EDIT");
  }

  // [F20] 投标时间取香港时间。
  public Tender submit(long actor, long id, Submission body) {
    var row = required(mapper.lock(id));
    if (!"PENDING_BID".equals(row.getStatus())) throw new BizException(CONFLICT, "TENDER_STATE");
    var patch = new Tender();
    if (body != null) {
      patch.setSubmittedAmount(body.submittedAmount());
      patch.setReceiptNo(body.receiptNo());
      patch.setSubmissionNote(body.submissionNote());
    }
    patch.setSubmittedAt(
        body != null && body.replyDate() != null
            ? body.replyDate().atStartOfDay()
            : LocalDateTime.now(HK));
    patch.setStatus("SUBMITTED");
    return save(actor, row, patch, "SUBMIT");
  }

  // [F20] 中标和落标须先投标，取消或不投标直接归档。
  public Tender decide(long actor, long id, Decision f) {
    var row = required(mapper.lock(id));
    boolean won = "WON".equals(f.status());
    if (!"SUBMITTED".equals(row.getStatus())
        && !("PENDING_BID".equals(row.getStatus())
            && Set.of("CANCELLED", "NO_BID").contains(f.status())))
      throw new BizException(CONFLICT, "TENDER_STATE");
    String category = row.getTenderCategory() == null ? f.winCategory() : row.getTenderCategory();
    if (won && category == null) throw new BizException(BAD_REQUEST, "CATEGORY_REQUIRED");
    var patch = new Tender();
    patch.setStatus(f.status());
    patch.setWinCategory(won ? category : null);
    patch.setCloseReason(won ? null : f.closeReason());
    var result = save(actor, row, patch, "DECIDE");
    if (won) notices.publish("TENDER_WON", id);
    return result;
  }

  // [门禁4] 两条路径均从标书行锁开始。
  private Tender won(long id) {
    var row = required(mapper.lock(id));
    if (!"WON".equals(row.getStatus())) throw new BizException(CONFLICT, "TENDER_NOT_WON");
    return row;
  }

  // [F21/门禁4] 无报价直申。
  public Won mr(long actor, long id, String key, Plan plan) {
    won(id);
    if (plan == null || plan.items() == null || plan.items().isEmpty())
      throw new BizException(BAD_REQUEST, "MATERIAL_REQUIRED");
    var names = plan.stages() == null ? List.of("施工") : plan.stages();
    return replay.once(
        actor,
        "TENDER_MR",
        key,
        List.of(id, names, plan.items()),
        Won.class,
        () -> {
          var result = quotes.material(actor, id, null, null, names);
          if (!result.reused())
            for (var item : plan.items())
              quotes.demand(
                  result.mrId(), item.itemName(), item.model(), item.skuCode(), item.qty());
          return result;
        });
  }

  // [F21] 中标后按合同发起报价。
  public Quotation quote(long actor, long id) {
    var row = won(id);
    if (row.getContractId() == null) throw new BizException(CONFLICT, "CONTRACT_REQUIRED");
    var quote = quotes.fromTender(actor, row.getContractId(), id, row.getWinCategory());
    notices.publish("TENDER_QUOTE", quote.getId());
    return quote;
  }
}
