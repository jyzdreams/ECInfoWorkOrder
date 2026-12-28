package com.ec.workorder.storage;

import java.io.InputStream;
import java.net.URI;
import java.time.Duration;

public interface StorageService {
  void put(String key, InputStream content, long length, String contentType);

  byte[] read(String key);

  URI signedDownload(String key, Duration ttl);
}
