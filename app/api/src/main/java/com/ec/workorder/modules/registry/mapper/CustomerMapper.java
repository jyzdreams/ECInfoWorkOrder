package com.ec.workorder.modules.registry.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.registry.entity.CustomerEntity;
import com.ec.workorder.modules.registry.dto.OperationHistoryVO;
import java.util.List;
import org.apache.ibatis.annotations.*;

// [F01] 客户单表增删改查使用 BaseMapper。
@Mapper
public interface CustomerMapper extends BaseMapper<CustomerEntity> {
  @Select(
      "select a.id,a.action,a.created_at createdAt,coalesce(u.display_name,u.login) actor"
          + " from audit_logs a join users u on u.id=a.user_id where a.entity='customers'"
          + " and a.entity_id=#{id} order by a.id desc limit 100")
  List<OperationHistoryVO> history(long id);

  // [F01] 写入前锁定客户，保证审计前值与操作一致。
  @Select("SELECT * FROM customers WHERE id=#{id} FOR UPDATE")
  CustomerEntity lock(long id);

  @Update(
      "update customers set contact=#{contact},phone=#{phone},whatsapp=#{whatsapp},email=#{email}"
          + " where id=#{id}")
  int syncContactProfile(
      @Param("id") long id,
      @Param("contact") String contact,
      @Param("phone") String phone,
      @Param("whatsapp") String whatsapp,
      @Param("email") String email);

  @Select(
      "select c.*,u.display_name created_by_name,(select contract_no from contracts where"
          + " customer_id=c.id order by id limit 1) primary_contract_no from customers c left join"
          + " users u on u.id=c.created_by order by c.id desc")
  java.util.List<CustomerEntity> directory();

  @Select(
      "select c.id,c.name,c.contact,c.phone,c.address,c.region,ct.id contract_id,ct.contract_no"
          + " from customers c join contracts ct on ct.customer_id=c.id where c.enabled=1 and"
          + " (#{term}='' or c.name like concat('%',#{term},'%') or c.name_en like"
          + " concat('%',#{term},'%') or c.contact like concat('%',#{term},'%') or c.phone like"
          + " concat('%',#{term},'%') or ct.contract_no like concat('%',#{term},'%'))"
          + " order by c.id desc,ct.id desc")
  java.util.List<com.ec.workorder.modules.registry.dto.CustomerPickerVO> picker(
      @Param("term") String term);

  @Select(
      "select distinct coalesce(u.display_name,u.login) from users u join user_roles ur on"
          + " ur.user_id=u.id join roles r on r.id=ur.role_id where r.code='FINANCE' and"
          + " u.enabled=1 order by 1")
  java.util.List<String> finance();

  @Select(
      "select name_hk from sys_dicts where category='REGION' and enabled=1 order by sort_order,id")
  java.util.List<String> regions();

  @Insert(
      "insert into ec_contract_sequences(yr,last_no) values(#{year},0) on duplicate key update"
          + " last_no=last_no")
  void lockYear(String year);

  @Update(
      "update ec_contract_sequences set last_no=greatest(last_no,coalesce((select"
          + " max(cast(right(contract_no,5) as unsigned)) from contracts where contract_no regexp"
          + " concat('^.+',#{year},'[0-9]{5}$')),0))+1 where yr=#{year}")
  void advance(String year);

  @Select("select last_no from ec_contract_sequences where yr=#{year} for update")
  int sequence(String year);
}
