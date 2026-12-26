package com.ec.workorder.common;

public record Result<T>(String code, T data) {
  public static <T> Result<T> ok(T data) {
    return new Result<>("OK", data);
  }

  public static Result<Void> ok() {
    return ok(null);
  }
}
