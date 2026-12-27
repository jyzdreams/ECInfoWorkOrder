package com.ec.workorder.modules.quotation.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.quotation.entity.StoredFile;
import org.apache.ibatis.annotations.*;

@Mapper
public interface StoredFileMapper extends BaseMapper<StoredFile> {
  @Select(
      "select f.id,f.original_name from files f join file_links l on f.id=l.file_id where"
          + " l.entity_type='quotation_versions' and l.entity_id=#{id} order by l.id")
  java.util.List<com.ec.workorder.modules.quotation.dto.Forms.Attachment> attachments(long id);

  @Select(
      "select exists(select 1 from file_links where entity_type='quotation_versions' and"
          + " file_id=#{id})")
  boolean linked(long id);

  @Select(
      "select exists(select 1 from file_links l join calls c on c.id=l.entity_id where"
          + " l.entity_type='calls' and l.file_id=#{id} and "
          + com.ec.workorder.modules.call.mapper.CallMapper.VISIBLE
          + ")")
  boolean callFile(long actor, long id);
}
