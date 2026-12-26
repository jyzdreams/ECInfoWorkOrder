package com.ec.workorder.modules.call.service;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.BizException;
import com.ec.workorder.modules.call.mapper.ReplayMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
@RequiredArgsConstructor
public class ReplayService {
  private final ReplayMapper mapper;
  private final ObjectMapper json;

  // [F03/F04] 唯一键串行化并发重试，参数包含分流目标单号，失败随业务回滚。
  @Transactional(propagation = Propagation.MANDATORY)
  public <T> T once(
      long actor, String action, String key, Object request, Class<T> type, Supplier<T> work) {
    if (key == null) return work.get();
    if (key.isBlank() || key.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 256)
      throw new BizException(BAD_REQUEST, "INVALID_KEY");
    try {
      String hash =
          HexFormat.of()
              .formatHex(
                  MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(request)));
      mapper.reserve(actor, action, key, hash);
      var entry = mapper.lock(actor, action, key);
      if (!hash.equals(entry.requestHash()))
        throw new BizException(CONFLICT, "IDEMPOTENCY_CONFLICT");
      if (entry.responseJson() != null) return json.readValue(entry.responseJson(), type);
      T result = work.get();
      mapper.finish(entry.id(), json.writeValueAsString(result));
      return result;
    } catch (java.io.IOException | java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
