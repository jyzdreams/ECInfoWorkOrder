package com.ec.workorder.modules.tender.controller;

import com.ec.workorder.common.*;
import java.util.*;
import java.util.regex.Pattern;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class TenderOcrController {
  @org.springframework.beans.factory.annotation.Value("${OCR_API_URL:}")
  String endpoint;

  @PostMapping("/api/v1/ocr/tender")
  @Permission("tenders.write")
  public Result<?> recognize(@RequestParam MultipartFile file) throws java.io.IOException {
    String name =
        Objects.toString(file.getOriginalFilename(), "")
            .replaceFirst("(?i)\\.(pdf|png|jpe?g|webp|tiff?)$", "");
    if (file.isEmpty() || file.getSize() > 15000000 || name.equals(file.getOriginalFilename()))
      throw new BizException(HttpStatus.BAD_REQUEST, "INVALID_FILE");
    if (!endpoint.isBlank()) {
      var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
      factory.setConnectTimeout(4000);
      factory.setReadTimeout(20000);
      var parts = new org.springframework.util.LinkedMultiValueMap<String, Object>();
      parts.add("file", file.getResource());
      try {
        var fields =
            org.springframework.web.client.RestClient.builder()
                .requestFactory(factory)
                .build()
                .post()
                .uri(endpoint)
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(parts)
                .retrieve()
                .body(Map.class);
        if (fields != null)
          return Result.ok(fields.containsKey("data") ? fields.get("data") : fields);
      } catch (org.springframework.web.client.RestClientException ex) {
        throw new BizException(HttpStatus.BAD_GATEWAY, "OCR_UNAVAILABLE");
      }
    }
    String text = "";
    if (file.getOriginalFilename().toLowerCase(Locale.ROOT).endsWith(".pdf")) {
      try (var pdf = Loader.loadPDF(file.getBytes())) {
        var reader = new PDFTextStripper();
        reader.setEndPage(10);
        text = reader.getText(pdf);
      } catch (java.io.IOException ignored) {
        /* encrypted or image-only documents still allow filename suggestions */
      }
    }
    return Result.ok(parse(text, name));
  }

  static String find(String text, String pattern) {
    var m = Pattern.compile(pattern, Pattern.CASE_INSENSITIVE).matcher(text);
    return m.find() ? m.group(1).strip() : "";
  }

  public static Map<String, String> parse(String text, String name) {
    var out = new HashMap<String, String>();
    String input = text + "\n" + name.replace('_', '\n');
    String title = find(input, "(?:標題|标题|項目名稱|项目名称|Title|Project)\\h*[:：]\\h*([^\\n\\r]+)");
    out.put("title", title.isEmpty() ? name : title);
    out.put("customerName", find(input, "(?:客戶|客户|Client|Customer)\\h*[:：]\\h*([^\\r\\n]+)"));
    out.put(
        "tenderAmount",
        find(input, "(?:金額|金额|Amount|HKD|HK[$])[:：\\h]*(?:HKD|HK[$])?\\h*([\\d,]+(?:\\.\\d{1,2})?)")
            .replace(",", ""));
    String date =
        find(
            input,
            "(?:截標|截标|Deadline|Closing)[^\\d\\n]{0,12}(20\\d\\d[-/.年]\\d{1,2}[-/.月]\\d{1,2})");
    if (date.isEmpty()) date = find(input, "(20\\d\\d[-/.年]\\d{1,2}[-/.月]\\d{1,2})");
    if (!date.isEmpty()) {
      String[] d = date.split("\\D");
      try {
        out.put(
            "deadlineAt",
            java.time.LocalDate.of(
                    Integer.parseInt(d[0]), Integer.parseInt(d[1]), Integer.parseInt(d[2]))
                .toString());
      } catch (java.time.DateTimeException ignored) {
      }
    }
    out.put(
        "tenderCategory",
        find(input, "\\b(M\\+P|MP|M|P)\\b").replace("+", "").toUpperCase(Locale.ROOT));
    return out;
  }
}
