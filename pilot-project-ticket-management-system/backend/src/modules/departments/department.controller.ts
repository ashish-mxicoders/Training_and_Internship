import type { NextFunction, Request, Response } from "express";
import * as departmentService from "./department.service.js"

export async function list(_req: Request, res: Response, next: NextFunction) {
  try{
    const departments = await departmentService.listDepartments();
    res.status(200).json({success:true, departments})
  }catch(err){
    next(err)
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try{
    const department = await departmentService.createDepartment(req.body);
    res.status(201).json({success:true, department})
  }catch(err){
    next(err)
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const department = await departmentService.updateDepartment(req.params.id as string, req.body);
    res.status(200).json({ success: true, department });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await departmentService.deleteDepartment(req.params.id as string);
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
}
