package com.ec.workorder.common;

import org.springframework.http.HttpStatus;

public class BizException extends RuntimeException {
  final HttpStatus status;

  public BizException(HttpStatus status, String code) {
    super(code);
    this.status = status;
  }
}
