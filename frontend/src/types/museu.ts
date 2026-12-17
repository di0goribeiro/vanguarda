// Dados do museu
export interface Museu {
  nome: string;
  descricao: string;
  contactos?: {
    email?: string;
    telefone?: string;
    morada?: string;
  };
  horario?: string;
  imagem?: {
    url?: string; // "/uploads/....jpg" ou link http(s)
    creditos?: string; // fonte e licença 
  };
}