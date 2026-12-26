package com.ec.workorder.config;

import org.apache.ibatis.annotations.Mapper;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.Configuration;

@Configuration
@MapperScan(basePackages = "com.ec.workorder", annotationClass = Mapper.class)
public class MybatisPlusConfig {}
