import type { Request, Response, NextFunction } from "express";
import User from "../models/User.js";

export async function listar(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    next(err);
  }
}