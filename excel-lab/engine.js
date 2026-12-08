export const COLS = 'ABCDEFGHI'.split('');
export const ROWS = 16;
export const ORDERS = [
 ['02 Nov 2026','Rice · 5 kg','Abuja',4,8500,'Store','Ada'],
 ['02 Nov 2026','Cooking oil · 3 L','Lagos',3,7800,'Online','Tunde'],
 ['03 Nov 2026','Notebook pack','Abuja',12,1500,'Store','Ada'],
 ['03 Nov 2026','Laundry soap','Kano',8,2200,'Online','Musa'],
 ['04 Nov 2026','Pasta carton','Lagos',5,9600,'Store','Tunde'],
 ['04 Nov 2026','Milk powder · 400 g','Abuja',6,4200,'Online','Ada'],
 ['05 Nov 2026','Tea · 100 bags','Kano',10,1800,'Store','Musa'],
 ['05 Nov 2026','Biscuit carton','Lagos',4,6500,'Online','Tunde'],
];
export function address(col,row){return COLS[col]+row;}
export function point(ref){const m=/^\$?([A-I])\$?([1-9]\d?)$/i.exec(ref.trim());if(!m||+m[2]>ROWS)throw Error('Use a cell from A1 to I16.');return {c:COLS.indexOf(m[1].toUpperCase()),r:+m[2]};}
export function range(ref){const bits=ref.toUpperCase().replace(/\$/g,'').split(':');if(bits.length>2)throw Error('Use a reference such as D2:D9.');const a=point(bits[0]),b=point(bits[1]||bits[0]);return {c1:Math.min(a.c,b.c),c2:Math.max(a.c,b.c),r1:Math.min(a.r,b.r),r2:Math.max(a.r,b.r)};}
export function rangeName(s){const a=address(s.c1,s.r1),b=address(s.c2,s.r2);return a===b?a:a+':'+b;}
export function refs(s){const out=[];for(let r=s.r1;r<=s.r2;r++)for(let c=s.c1;c<=s.c2;c++)out.push(address(c,r));return out;}
export function baseWorkbook(){
 const cells={};['Date','Product','City','Units','Unit price','Sales','Channel','Sales rep','VAT'].forEach((v,c)=>cells[address(c,1)]=v);
 ORDERS.forEach((o,i)=>{const r=i+2;[o[0],o[1],o[2],o[3],o[4],`=D${r}*E${r}`,o[5],o[6],''].forEach((v,c)=>cells[address(c,r)]=v);});
 cells.C11='Total units';cells.C12='Average price';cells.C13='Largest sale';cells.C14='Smallest price';cells.C15='Order count';cells.H12='VAT rate';cells.I12=0.075;
 return {cells,formats:{},selection:range('A1'),table:false,tableRange:null,sheetName:'Sales',hint:0};
}
const errors={DIV0:'#DIV/0!',CYCLE:'#CYCLE!',VALUE:'#VALUE!',REF:'#REF!'};
export function evaluate(raw,cells,stack=[]){
 if(typeof raw==='number')return raw;if(raw==null||raw==='')return '';if(typeof raw!=='string'||!raw.startsWith('='))return raw;
 const source=raw.slice(1).trim().toUpperCase();if(!source)throw Error('Finish your formula after =.');
 const tokens=source.match(/\$?[A-Z]+\$?\d+|[A-Z]+|(?:\d+(?:\.\d*)?|\.\d+)|[+\-*/^():,;%]/g)||[];
 if(tokens.join('')!==source.replace(/\s/g,''))throw Error('That formula contains an unsupported character.');
 let pos=0;const peek=()=>tokens[pos];const take=()=>tokens[pos++];
 const num=v=>{if(Array.isArray(v))throw Error('A range needs a function such as SUM.');if(v===''||v==null)return 0;if(typeof v==='number'&&Number.isFinite(v))return v;throw Error(errors.VALUE);};
 const get=ref=>{point(ref);const key=ref.replace(/\$/g,'');if(stack.includes(key))throw Error(errors.CYCLE);return evaluate(cells[key]??'',cells,[...stack,key]);};
 function atom(){let t=take(),v;if(t===undefined)throw Error('Your formula is incomplete.');if(t==='('){v=expr();if(take()!==')')throw Error('Close your parentheses.');}
 else if(/^\$?[A-Z]+\$?\d+$/.test(t)){if(peek()===':'){take();const end=take();if(!end)throw Error('Add the last cell in your range.');v=refs(range(t+':'+end)).map(get);}else v=get(t);}
 else if(/^[A-Z]+$/.test(t)){if(take()!=='(')throw Error('Use parentheses after a function.');const args=[];if(peek()!==')'){args.push(expr());while(peek()===','||peek()===';'){take();args.push(expr());}}if(take()!==')')throw Error('Close your parentheses.');const values=args.flat();const numbers=values.filter(x=>typeof x==='number'&&Number.isFinite(x));switch(t){case 'SUM':v=numbers.reduce((a,b)=>a+b,0);break;case 'AVERAGE':if(!numbers.length)throw Error(errors.DIV0);v=numbers.reduce((a,b)=>a+b,0)/numbers.length;break;case 'MIN':v=numbers.length?Math.min(...numbers):0;break;case 'MAX':v=numbers.length?Math.max(...numbers):0;break;case 'COUNT':v=numbers.length;break;case 'ROUND':{const decimals=num(args[1]??0);v=Math.round((num(args[0])+Number.EPSILON)*10**decimals)/10**decimals;break;}default:throw Error('Try SUM, AVERAGE, MIN, MAX, COUNT or ROUND.');}}
 else if(/^(?:\d|\.)/.test(t))v=Number(t);else throw Error('Check your formula syntax.');
 while(peek()==='%'){take();v=num(v)/100;}return v;}
 function power(){let v=atom();if(peek()==='^'){take();v=num(v)**num(unary());}return v;}
 function unary(){if(peek()==='+'){take();return num(unary());}if(peek()==='-'){take();return -num(unary());}return power();}
 function term(){let v=unary();while(peek()==='*'||peek()==='/'){const op=take(),right=num(unary());if(op==='/'&&right===0)throw Error(errors.DIV0);v=op==='*'?num(v)*right:num(v)/right;}return v;}
 function expr(){let v=term();while(peek()==='+'||peek()==='-'){const op=take(),right=num(term());v=op==='+'?num(v)+right:num(v)-right;}return v;}
 const value=expr();if(pos!==tokens.length)throw Error('Check the formula syntax.');if(Array.isArray(value))throw Error('Use a function around your range.');if(typeof value==='number'&&!Number.isFinite(value))throw Error(errors.VALUE);return value;
}
export function cellValue(book,ref){try{return evaluate(book.cells[ref],book.cells,[ref]);}catch(e){return e.message.startsWith('#')?e.message:'#ERROR!';}}
export const TASKS=[
 {id:'cell',module:'The basics',title:'Find a cell',short:'Cell references',type:'selection',target:'E4',duration:'1 min',intro:'Every cell has an address: its column letter, then its row number.',prompt:'Select E4, the unit price for the notebook pack.',why:'Column E meets row 4. The price in this cell is ₦1,500.',hints:['Look for column E across the top and row 4 down the left.','Click their intersection, or type E4 in the Name Box and press Enter.']},
 {id:'range',module:'The basics',title:'Select a range',short:'Ranges',type:'selection',target:'D2:D9',duration:'1 min',intro:'A range is a group of cells. A colon means “from this cell to that cell”.',prompt:'Select D2:D9, all eight quantities in the Units column.',why:'D2:D9 contains 8 cells. The column heading in D1 is outside this range.',hints:['Start at D2 and drag down to D9. On touch screens, use the Name Box.','Type D2:D9 in the Name Box beside fx, then press Enter.']},
 {id:'multiply',module:'Beginner formulas',title:'Calculate a sale',short:'Multiply with *',type:'formula',target:'F2',blank:['F2'],duration:'2 min',intro:'Formulas begin with =. Use cell references so your result updates when the data changes.',prompt:'In F2, multiply the units in D2 by the unit price in E2.',why:'4 × ₦8,500 = ₦34,000. Changing either input recalculates this sale.',hints:['Click F2, then enter a formula in the formula bar. The multiplication sign is *.','Enter =D2*E2, then press Enter.'],result:34000,pattern:'multiply'},
 {id:'sum',module:'Beginner formulas',title:'Add up units',short:'SUM',type:'formula',target:'D11',duration:'2 min',intro:'SUM adds every numeric value in a range, making totals faster to calculate.',prompt:'In D11, use SUM to total the units in D2:D9.',why:'FaradMart sold 52 units across these eight orders.',hints:['Start with =SUM( and place the Units range inside the parentheses.','Enter =SUM(D2:D9) in D11.'],result:52,fn:'SUM',ref:'D2:D9'},
 {id:'average',module:'Beginner formulas',title:'Find the average',short:'AVERAGE',type:'formula',target:'E12',duration:'2 min',intro:'AVERAGE adds the numbers and divides by how many numeric cells it finds.',prompt:'In E12, use AVERAGE to find the mean unit price in E2:E9.',why:'The eight unit prices have a mean of ₦5,262.50. This is an unweighted average.',hints:['Use AVERAGE with the Unit price column, excluding its heading.','Enter =AVERAGE(E2:E9) in E12.'],result:5262.5,fn:'AVERAGE',ref:'E2:E9'},
 {id:'max',module:'Beginner formulas',title:'Spot the largest sale',short:'MAX',type:'formula',target:'F13',duration:'2 min',intro:'MAX returns the largest number in a range.',prompt:'In F13, use MAX to find the largest sale in F2:F9.',why:'The pasta carton order has the largest sale: ₦48,000.',hints:['Use the Sales values in F2:F9.','Enter =MAX(F2:F9) in F13.'],result:48000,fn:'MAX',ref:'F2:F9'},
 {id:'count',module:'Beginner formulas',title:'Count the orders',short:'COUNT',type:'formula',target:'D15',duration:'2 min',intro:'COUNT counts numeric cells. It does not add the quantities or count text labels.',prompt:'In D15, use COUNT on D2:D9 to count the orders.',why:'There are 8 numeric entries, so there are 8 orders in this sample.',hints:['Count the numeric Units cells, one for each order.','Enter =COUNT(D2:D9) in D15.'],result:8,fn:'COUNT',ref:'D2:D9'},
 {id:'absolute',module:'Beginner formulas',title:'Lock a reference',short:'Absolute references',type:'formula',target:'I2',duration:'3 min',intro:'Dollar signs lock a reference. $I$12 keeps both column I and row 12 fixed when a formula is copied.',prompt:'In I2, multiply F2 by the VAT practice rate in I12. Lock I12 with dollar signs.',why:'₦34,000 × 7.5% = ₦2,550. The 7.5% is an illustrative practice input.',hints:['Use F2 for this sale and $I$12 for the fixed rate.','Enter =F2*$I$12 in I2.'],result:2550,pattern:'absolute'},
 {id:'table',module:'Organise & format',title:'Make a table',short:'Tables',type:'table',target:'A1:H9',duration:'2 min',intro:'A table groups related data, keeps headers visible and adds useful filtering controls.',prompt:'Select A1:H9, then choose “Format as table” in the toolbar.',why:'Your sales data now has a header row, banded rows and working column filters.',hints:['Include row 1, because it contains your headings. Use the Name Box to select A1:H9.','With A1:H9 selected, click Format as table.']},
 {id:'currency',module:'Organise & format',title:'Format money',short:'Currency format',type:'currency',target:'E2:F9',duration:'1 min',intro:'Number formatting changes how a value looks, while keeping the underlying number available for calculations.',prompt:'Select E2:F9 and click the ₦ currency button.',why:'Unit prices and sales now display as naira with two decimal places. The numbers are unchanged.',hints:['The target is two columns: E2 through F9.','Type E2:F9 in the Name Box, press Enter, then click ₦.']},
 {id:'bold',module:'Organise & format',title:'Make headers stand out',short:'Bold headers',type:'bold',target:'A1:H1',duration:'1 min',intro:'Consistent headings make a worksheet easier to scan.',prompt:'Select A1:H1, then apply Bold using the B button.',why:'Bold headings help readers distinguish labels from the data beneath them.',hints:['Select the first row of your dataset, from A1 to H1.','Type A1:H1 in the Name Box and click B.']},
 {id:'rename',module:'Organise & format',title:'Name your worksheet',short:'Sheet naming',type:'rename',target:'November Sales',duration:'1 min',intro:'A useful sheet name tells someone what they will find before they open it.',prompt:'Rename the Sales worksheet to November Sales using the pencil beside the sheet tab.',why:'Descriptive names keep workbooks organised as you add more months.',hints:['Find the sheet tab at the bottom of the workbook. Click its pencil icon.','Enter November Sales and save the name.']},
];
export function newAttempt(task){const b=baseWorkbook();(task?.blank||[]).forEach(ref=>b.cells[ref]='');if(task&&task.type==='formula')b.selection=range(task.target);return b;}
export function grade(task,book){
 const selected=rangeName(book.selection);if(task.type==='selection')return selected===task.target;
 if(task.type==='rename')return book.sheetName.trim().toLowerCase()==='november sales';
 if(task.type==='table')return book.table&&book.tableRange==='A1:H9';
 if(task.type==='bold'||task.type==='currency')return refs(range(task.target)).every(ref=>task.type==='bold'?book.formats[ref]?.bold:book.formats[ref]?.number==='currency');
 const raw=book.cells[task.target];if(typeof raw!=='string'||!raw.startsWith('='))return false;
 const f=raw.toUpperCase().replace(/\s/g,'');let structure=false;
 if(task.pattern==='multiply')structure=/D\$?2/.test(f)&&/E\$?2/.test(f)&&f.includes('*');
 else if(task.pattern==='absolute')structure=/F\$?2/.test(f)&&f.includes('$I$12')&&f.includes('*');
 else structure=f.includes(task.fn+'(')&&f.replace(/\$/g,'').includes(task.ref);
 try{return structure&&Math.abs(evaluate(raw,book.cells,[task.target])-task.result)<0.00001;}catch{return false;}
}
