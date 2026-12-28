package com.ec.workorder.modules.admin;

import com.ec.workorder.common.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@lombok.RequiredArgsConstructor
public class DictionaryController {
  private final JdbcTemplate db;

  @GetMapping("/api/v1/dicts/active")
  @Permission("session")
  public Result<Map<String, List<Map<String, Object>>>> active() {
    var rows =
        db.queryForList(
            "select id,description,channel,created_at createdAt,category,item_code itemCode,name_cn"
                + " nameCn,name_hk nameHk,sort_order sortOrder from sys_dicts where enabled=1 order"
                + " by category,sort_order,id");
    return Result.ok(
        rows.stream()
            .collect(java.util.stream.Collectors.groupingBy(r -> r.get("category").toString())));
  }
}
