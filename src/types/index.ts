export type FactoryId = 'golden' | 'bamze' | 'dairy' | 'agri' | 'livestock';

export interface Factory {
  id: FactoryId;
  name: string;
  nameEn: string;
  color: string;
  logo: string;
  employees: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  factoryId: FactoryId | 'group';
  department: string;
  avatar: string;
}

export type LetterType = 'incoming' | 'outgoing' | 'internal' | 'confidential' | 'urgent' | 'normal' | 'circular' | 'management' | 'legal' | 'financial' | 'hr';
export type LetterStatus = 'draft' | 'pending' | 'in-review' | 'approved' | 'rejected' | 'archived';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type Confidentiality = 'public' | 'internal' | 'confidential' | 'secret';

export interface Letter {
  id: string;
  number: string;
  date: string;
  subject: string;
  sender: string;
  recipient: string;
  cc: string[];
  factoryId: FactoryId;
  department: string;
  type: LetterType;
  priority: Priority;
  confidentiality: Confidentiality;
  status: LetterStatus;
  description: string;
  attachments: number;
  assignee: string;
  deadline: string;
  createdAt: string;
  signatureCode?: string;
  signatureHash?: string;
  signedAt?: string;
  signedBy?: string;
}

export interface Employee {
  id: string;
  personnelCode: string;
  name: string;
  phone: string;
  position: string;
  department: string;
  factoryId: FactoryId;
  manager: string;
  hireDate: string;
  contractType: string;
  status: 'active' | 'inactive' | 'on-leave';
  avatar: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  factoryId: FactoryId;
  participants: string[];
  agenda: string;
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled';
  minutes: string;
  resolutions: Resolution[];
}

export interface Resolution {
  id: string;
  text: string;
  assignee: string;
  deadline: string;
  status: 'pending' | 'in-progress' | 'completed' | 'overdue';
}

export interface Task {
  id: string;
  title: string;
  description: string;
  assignee: string;
  supervisor: string;
  priority: Priority;
  status: 'todo' | 'in-progress' | 'review' | 'done';
  progress: number;
  deadline: string;
  factoryId: FactoryId;
  createdAt: string;
}

export interface Contract {
  id: string;
  number: string;
  counterparty: string;
  subject: string;
  amount: number;
  startDate: string;
  endDate: string;
  factoryId: FactoryId;
  status: 'active' | 'expiring' | 'expired' | 'terminated';
  owner: string;
  attachments: number;
}

export interface PurchaseRequest {
  id: string;
  number: string;
  requester: string;
  department: string;
  factoryId: FactoryId;
  description: string;
  quantity: number;
  priority: Priority;
  status: 'pending' | 'approved' | 'rejected' | 'in-progress' | 'completed';
  createdAt: string;
  estimatedCost: number;
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  factoryId: FactoryId;
  location: string;
  owner: string;
  purchaseDate: string;
  status: 'active' | 'maintenance' | 'retired' | 'broken';
  condition: string;
}

export interface SupportTicket {
  id: string;
  number: string;
  title: string;
  requester: string;
  factoryId: FactoryId;
  category: 'hardware' | 'software' | 'network' | 'printer' | 'other';
  priority: Priority;
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  assignee: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface Document {
  id: string;
  name: string;
  type: string;
  folder: string;
  factoryId: FactoryId;
  confidentiality: Confidentiality;
  owner: string;
  createdAt: string;
  size: string;
  version: number;
  fileId?: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'error';
  read: boolean;
  createdAt: string;
}

export interface LeaveRequest {
  id: string;
  employee: string;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
  status: 'pending' | 'approved' | 'rejected';
  factoryId: FactoryId;
}

export interface MissionRequest {
  id: string;
  employee: string;
  destination: string;
  purpose: string;
  startDate: string;
  endDate: string;
  estimatedCost: number;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  factoryId: FactoryId;
}