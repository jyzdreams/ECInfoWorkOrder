package com.ec.workorder.common;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
@RequiredArgsConstructor
public class AuditService {
  private final AuditMapper mapper;
  private final ObjectMapper json;

  // [F01/F02] 与业务共用事务，快照写入失败则整笔回滚。
  @Transactional(propagation = Propagation.MANDATORY)
  public <T> void append(long actor, String action, String entity, long id, T before, T after) {
    try {
      mapper.append(
          new AuditMapper.Entry(
              actor,
              action,
              entity,
              id,
              json.writeValueAsString(before),
              json.writeValueAsString(after)));
    } catch (JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }
}
