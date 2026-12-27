package com.ec.workorder.modules.quotation.service;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.quotation.dto.Forms.Attachment;
import com.ec.workorder.modules.quotation.entity.StoredFile;
import com.ec.workorder.modules.quotation.mapper.StoredFileMapper;
import com.ec.workorder.storage.StorageService;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
@Transactional
public class AttachmentService {
  private final StorageService storage;
  private final com.ec.workorder.modules.field.service.FieldReports reports;
  private final StoredFileMapper files;
  private final AuditService audit;
  private final com.ec.workorder.modules.auth.AuthMapper auth;
  private final com.ec.workorder.modules.field.mapper.CompletionMapper completion;
  private final com.ec.workorder.modules.field.service.OrderAccess access;

  // [F06] 文件头与扩展名、声明类型必须一致。
  private boolean matches(String name, String mime, byte[] data) {
    String signature = HexFormat.of().formatHex(data, 0, Math.min(8, data.length));
    return switch (mime) {
      case "application/pdf" -> name.endsWith(".pdf") && signature.startsWith("255044462d");
      case "image/png" -> name.endsWith(".png") && signature.equals("89504e470d0a1a0a");
      case "image/jpeg" ->
          (name.endsWith(".jpg") || name.endsWith(".jpeg")) && signature.startsWith("ffd8ff");
      default -> false;
    };
  }

  // [F06] 原名仅作展示，物理路径使用独立随机键。
  public Attachment upload(long actor, MultipartFile file) throws IOException {
    // [F16~F18] 师傅可上传现场附件
    if (!auth.granted(actor, "tenders.write")
        && !auth.granted(actor, "calls.write")
        && !auth.granted(actor, "quotes.write")
        && !auth.granted(actor, "dispatch.write")
        && !auth.granted(actor, "field.execute"))
      throw new BizException(HttpStatus.FORBIDDEN, "ACCESS_DENIED");
    String name = Objects.toString(file.getOriginalFilename(), "");
    String mime = Objects.toString(file.getContentType(), "");
    if (file.isEmpty()
        || file.getSize() > 10485760
        || name.length() > 255
        || name.contains("/")
        || name.contains("\\")
        || name.chars().anyMatch(Character::isISOControl))
      throw new BizException(HttpStatus.BAD_REQUEST, "INVALID_FILE");
    byte[] data = file.getBytes();
    if (!matches(name.toLowerCase(Locale.ROOT), mime, data))
      throw new BizException(HttpStatus.BAD_REQUEST, "INVALID_FILE");
    var f = new StoredFile();
    f.setOriginalName(name);
    f.setMimeType(mime);
    f.setStorageKey(UUID.randomUUID().toString());
    f.setUploadedBy(actor);
    f.setSizeBytes(file.getSize());
    try {
      f.setSha256(
          HexFormat.of()
              .formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(data)));
    } catch (java.security.NoSuchAlgorithmException ex) {
      throw new IllegalStateException(ex);
    }
    storage.put(f.getStorageKey(), new ByteArrayInputStream(data), data.length, mime);
    files.insert(f);
    var result = new Attachment(f.getId(), name);
    audit.append(actor, "UPLOAD", "files", f.getId(), null, result);
    return result;
  }

  // [F06] 未挂单的文件仅上传者可见。
  public ResponseEntity<byte[]> download(long actor, long id) {
    var f = files.selectById(id);
    // [F16~F18] 现场附件逐单授权，报价读取权不能用于查看签字
    var orders = completion.linkedOrders(id);
    if (f == null
        || (orders.isEmpty()
            ? (actor != f.getUploadedBy()
                && !(auth.granted(actor, "tenders.read") && files.tenderFile(id))
                && !(auth.granted(actor, "calls.read") && files.callFile(actor, id))
                && !(auth.granted(actor, "quotes.read") && files.linked(id)))
            : orders.stream().noneMatch(order -> access.readable(actor, order))
                && !(auth.granted(actor, "field.reports") && reports.attachment(actor, id))))
      throw new BizException(HttpStatus.NOT_FOUND, "FILE_NOT_FOUND");
    return ResponseEntity.ok()
        .header(
            "Content-Disposition",
            ContentDisposition.attachment()
                .filename(f.getOriginalName(), StandardCharsets.UTF_8)
                .build()
                .toString())
        .cacheControl(CacheControl.noStore())
        .contentType(MediaType.APPLICATION_OCTET_STREAM)
        .body(storage.read(f.getStorageKey()));
  }
}
