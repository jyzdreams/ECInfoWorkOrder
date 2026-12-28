package com.ec.workorder.storage;

import java.io.*;
import java.net.URI;
import java.nio.file.*;
import java.time.Duration;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class LocalStorage implements StorageService {
  @Value("${ec.storage.root:${java.io.tmpdir}/ec-workorder-files}")
  private Path root;

  // [F06] 只允许服务端生成的对象键。
  private Path path(String key) {
    return root.resolve(UUID.fromString(key).toString());
  }

  // [F06] 不覆盖已有文件。
  public void put(String key, InputStream content, long length, String contentType) {
    try {
      Files.createDirectories(root);
      Files.copy(content, path(key));
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  // [F06] 鉴权后由应用代理下载。
  public byte[] read(String key) {
    try {
      return Files.readAllBytes(path(key));
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  // [F06] 本地存储不公开磁盘地址。
  public URI signedDownload(String key, Duration ttl) {
    throw new UnsupportedOperationException("本地文件仅支持鉴权下载");
  }
}
