export interface QuizQuestion {id:string;skill:string;prompt:string;options:{id:string;text:string}[];page:number;audio:{kind:'practice';file:string}|{kind:'textbook';track:number};source:string}
export interface QuizDetail extends QuizQuestion {answer:string;explanation:string;selected:string;correct:boolean}
export interface QuizAttempt {id:string;lessonId:string;createdAt:number;submittedAt:number|null;version:number;score:number|null;choices:Record<string,string>;total:number;questions:QuizQuestion[];report?:{correct:number;details:QuizDetail[];skills:{skill:string;total:number;correct:number}[];recommendations:string[]}}
export interface QuizHistory {id:string;lessonId:string;createdAt:number;submittedAt:number|null;score:number|null}
