package com.ec.workorder.modules.registry.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.registry.entity.CustomerContactEntity;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface CustomerContactMapper extends BaseMapper<CustomerContactEntity> {
  @Select(
      "select id,customer_id,name,phone,whatsapp,email,position_title position,notes,is_default"
          + " defaultContact from"
          + " customer_contacts where customer_id=#{customerId} order by is_default desc,id")
  List<CustomerContactEntity> byCustomer(long customerId);

  @Select(
      "select id,customer_id,name,phone,whatsapp,email,position_title position,notes,is_default"
          + " defaultContact from"
          + " customer_contacts order by customer_id,id")
  List<CustomerContactEntity> all();

  @Select(
      "select id,customer_id,name,phone,whatsapp,email,position_title position,notes,is_default"
          + " defaultContact from customer_contacts where id=#{id}")
  CustomerContactEntity find(long id);

  @Update(
      "update customer_contacts set is_default=false where customer_id=#{customerId} and"
          + " id<>#{keepId}")
  int clearDefaultExcept(long customerId, long keepId);

  @Update("update customer_contacts set is_default=false where customer_id=#{customerId}")
  int clearDefault(long customerId);
}
