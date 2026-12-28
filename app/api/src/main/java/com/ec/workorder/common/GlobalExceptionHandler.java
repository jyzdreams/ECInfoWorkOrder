package com.ec.workorder.common;

import com.ec.workorder.modules.field.service.Scheduling.Conflict;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {
  @ExceptionHandler(Conflict.class)
  ResponseEntity<Result<?>> conflict(Conflict e) {
    return ResponseEntity.status(409)
        .body(new Result<>("SCHEDULE_CONFLICT", java.util.Map.of("conflicts", e.conflicts)));
  }

  @ExceptionHandler(BizException.class)
  ResponseEntity<Result<Void>> business(BizException e) {
    return ResponseEntity.status(e.status).body(new Result<>(e.getMessage(), null));
  }

  @Override
  protected ResponseEntity<Object> createResponseEntity(
      Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    return new ResponseEntity<>(new Result<>("HTTP_" + status.value(), null), headers, status);
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<Result<Void>> unexpected(Exception e) {
    logger.error("业务请求异常", e);
    return ResponseEntity.internalServerError().body(new Result<>("INTERNAL_ERROR", null));
  }
}
