// Fish exchange engine imported from the supplied standalone APK.
'use strict';
(() => {
const modules = Object.create(null);
let draft;
modules['browser-storage'] = {
  readFileSync() {
    if (draft) return draft;
    throw Object.assign(Error('尚无账本'), {code:'ENOENT'});
  },
  randomBytes(n) {
    const bytes = crypto.getRandomValues(new Uint8Array(n));
    return {toString: () => Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('')};
  },
  randomUUID() { return crypto.randomUUID?.() ?? modules['browser-storage'].randomBytes(16).toString(); },
};
modules['issuers'] = (() => {
// 虚构企业。每个赛季从上市池选开盘阵容；未开盘的企业留给盘中挂牌。
const issuers=[
 ['601','珊瑚养殖','养殖',1460,'新育苗线'],['602','鲸运物流','航运',2180,'近海快线'],['603','贝壳矿业','资源',1260,'深礁采区'],['604','水母电力','能源',1650,'备用电网'],
 ['605','海星百货','消费',930,'滨海门店'],['606','潮汐科技','科技',2540,'潮位监测器'],['607','海马船舶','制造',1880,'中型维修坞'],['608','浪潮储能','储能',2310,'海上储能舱'],
 ['609','蓝藻净化','环保',1170,'藻床净化站'],['610','灯塔通信','通信',2070,'离岸通信站'],['611','岩礁冷链','物流',1465,'深冷中转仓'],['612','泡泡饮料','消费',890,'海盐汽水线'],
 ['613','海峡风机','能源',2410,'近岸风机群'],['614','贝塔传感','科技',1860,'水下传感阵列'],['615','夜港旅业','文旅',1090,'观潮民宿群'],['616','银鳍育种','养殖',1350,'耐潮鱼种场'],
 ['617','深水建材','资源',1190,'耐腐蚀骨料'],['618','蓝湾自控','制造',2220,'码头自动化设备'],['619','潮石电池','储能',2270,'钠离子电池舱'],['620','海绵回收','环保',980,'沿岸回收站'],
 ['621','船笛网络','通信',1730,'港区窄带网络'],['622','云帆货运','航运',1950,'岛间货运线'],['623','盐岸食品','消费',1080,'海盐烘焙线'],['624','潮迹观测','科技',1690,'海流探测浮标'],
 ['625','浅屿藻场','养殖',1320,'食用藻培育区'],['626','白帆船机','制造',2000,'小型船用发动机'],['627','海钟传媒','文旅',1530,'港口展演场地'],['628','港桥工程','基建',1820,'临海栈桥工程'],
 ['629','银滩水务','环保',1150,'沿岸供水管线'],['630','浮岛电网','能源',2070,'离岛微电网']
];

const regions=['北湾','雾礁','月岬','青屿','远汐','晨港','沙洲','冬湾','深峡','星塘'];
const businesses=[
 ['云桨冷运','物流',1480,'恒温配送网'],['银盐作坊','消费',1130,'海盐食品线'],['风弦能源','能源',2290,'海上风能阵列'],
 ['听浪设备','科技',1820,'海况传感器'],['泊帆建造','制造',1940,'港机装配线'],['雨礁循环','环保',1190,'藻水回收站'],['岛光通信','通信',2120,'水面中继站']
];
for(const [i,region] of regions.entries())for(const [j,[brand,sector,price,product]] of businesses.entries()){
 issuers.push([String(631+i*7+j),region+brand,sector,price+((i*97+j*41)%480)-220,region+product]);
}

const testOpeningIds=issuers.slice(0,10).map(x=>x[0]);
function openingRoster(rng=Math.random,ids){
 if(ids){const out=ids.map(id=>issuers.find(x=>x[0]===id));if(out.some(x=>!x)||new Set(ids).size!==10)throw Error('开盘名单不完整');return out;}
 const shuffled=[...issuers];
 for(let i=0;i<10;i++){const pick=i+Math.floor(rng()*(shuffled.length-i));[shuffled[i],shuffled[pick]]=[shuffled[pick],shuffled[i]];}
 return shuffled.slice(0,10).sort((a,b)=>a[0].localeCompare(b[0]));
}

return {issuers, testOpeningIds, openingRoster};
})();
modules['ipo-prospectus'] = (() => {
// 公示内容只使用公司名录和赛季编号，不读取交易账本、风险抽签或复核结果。
const profiles={
 养殖:['苗种培育和成品供货',[
  ['试养批次已有出货记录。','目前只披露了一个批次，跨季成活率还未披露。'],
  ['合作养殖户签了下一批采购意向。','意向单没有约定最低采购量，能否形成稳定订单待核。'],
  ['公司披露近期完成了一轮水质抽检。','抽检覆盖哪些养殖区尚未说明。']]],
 航运:['近海客货运输和航线调度',[
  ['近期公布了一版新船期，并开放试运预订。','旺季泊位仍在申请，试运船期能否常态化待核。'],
  ['港口披露近期有试航靠泊记录。','公开记录没有列出实际载货量与空驶比例。'],
  ['已有商户预约下一轮运力。','预约不等同于锁定运费，后续收入仍不明朗。']]],
 资源:['矿料开采、筛分和供货',[
  ['近期披露了送样记录，有下游厂商收样。','样品达标能否代表整片采区，仍待连续抽检。'],
  ['已有一小批矿料完成试运。','试运没有披露采掘和运输成本。'],
  ['公司完成了一轮采区测绘。','测绘范围与最终获准开采的范围是否一致，尚未说明。']]],
 能源:['发电设备运营和电力供应',[
  ['公司披露了一段试运行曲线。','试运行的出力能否覆盖用电高峰，仍缺连续记录。'],
  ['项目已提交一批并网验收资料。','正式接入时间和结算条款尚未披露。'],
  ['运维方近期做过备用切换演练。','演练只覆盖部分设备，持续供电能力待核。']]],
 消费:['食品零售、加工或门店供货',[
  ['试销点已有首批订单。','订单是否来自重复购买、退货占多少，尚未披露。'],
  ['近期公布了两处渠道补货安排。','补货量不等于实际售出量，库存周转待核。'],
  ['披露了一轮新货品质检和上架记录。','目前没有披露促销结束后的毛利。']]],
 科技:['监测设备研发、交付和维护',[
  ['样机已进入现场试用。','试用通过不代表批量验收；故障率和正式订单待核。'],
  ['近期发布过一次校准报告。','报告覆盖的是实验环境，外海长期表现仍未知。'],
  ['公司登记了一次软件升级和设备回访。','付费维护与免费试用的收入比例还未披露。']]],
 制造:['港口设备生产、装配和维修',[
  ['一批样件进入交付验收。','主要设备为自有还是租用，公示资料未写清。'],
  ['公司披露了一份维修或装配排期。','排期未说明哪些订单已经收款。'],
  ['近期有一条产线完成联调。','批量良品率、返工成本和正式产能待核。']]],
 储能:['储能设备集成和备用容量服务',[
  ['完成了一轮充放电试验。','短期试验不能说明长期衰减，寿命曲线待补。'],
  ['已有试点方登记备用容量。','登记容量与实际付费采购量是否一致，尚未披露。'],
  ['近期披露过一份并联调试记录。','多套设备同时运行时的稳定性未披露。']]],
 环保:['水处理、回收和环保设施运维',[
  ['公司公示了一次达标取样。','取样时段较短，旺季处理负荷下是否达标待核。'],
  ['试点有首批处理量和回收记录。','只公布了处理量，未披露耗材和处置费用。'],
  ['近期有客户提出扩大试点。','是否已获批、能否转为长期付费服务尚未明确。']]],
 通信:['通信站点建设、接入和链路运维',[
  ['公司披露了一次备用链路切换记录。','是否在高负荷时段测试，公示资料没有写明。'],
  ['一处站点已试接入，公布了覆盖范围。','试接入的频段和长期使用条件尚未确认。'],
  ['近期有设备到站和组网记录。','有设备到站不等于已接入付费客户，实际负载待核。']]],
 物流:['冷链仓储、中转和恒温配送',[
  ['一条试配送线路已有签收和温控记录。','试单的样本较小，满仓时的温差和损耗待核。'],
  ['公司公布了新增中转仓的排期。','公示未说明仓库是自有还是租用，也未披露续租条款。'],
  ['已披露一批固定客户的预约配送量。','预约量是否有最低付费承诺，尚未说明。']]],
 文旅:['港口旅游、住宿或演出运营',[
  ['近期公布了首批预订和场次。','预订中有多少可无条件退款，尚未披露。'],
  ['一处场地完成了试运营。','试运营人流是否能延续到淡季，仍待观察。'],
  ['有渠道商预约节庆档期。','公开安排没有列明分成比例和退订责任。']]],
 基建:['港湾设施工程施工和维护',[
  ['已披露一段试施工的验收记录。','后续工程量还未确认，首段验收不代表整标段完工。'],
  ['公司公布了下一批施工窗口。','是否已锁定施工预算和进度款，资料未列明。'],
  ['近期提交过一轮增补工程清单。','增补预算是否获批，以及延期由谁承担，仍待核。']]]
};

function publicProspectus([id,,sector,,product],season){
 const [business,variants]=profiles[sector];
 const [clue,doubt]=variants[(Number(id)+Math.floor(Number(id)/7)+season)%variants.length];
 return {business:`经营${business}，本次披露的代表项目为「${product}」。`,clue,doubt};
}

return {publicProspectus};
})();
modules['market-expansion'] = (() => {
const {issuers} = modules['issuers'];
const beats=[
 ['供货','供货续约进入最后一轮','主合同全量续签','主合同转交竞争者','续签少量订单','续约量与去年相近','一项附单被撤回'],
 ['产能','新产能进入试运行','试运行后提前满产','试运行中止并暂停扩产','辅助线获准投用','仍按原计划爬坡','产能爬坡略慢'],
 ['质检','例行抽检加做复测','复测通过并加快交付','多批产品需要返工','少数批次提前放行','合格率基本持平','一批交付延后'],
 ['成本','关键耗材启动比价','签下低价长期采购协议','主要供应商集中提价','一项耗材降价','综合采购价基本不变','一个品类成本略升'],
 ['渠道','外海合作渠道试销','新渠道确认全区铺货','试销终止且取消扩区','一处试销点转为常设','试销范围维持原样','部分档期延后'],
 ['回款','主要客户更新付款安排','大部分欠款提前结清','主要应收款出现坏账风险','收到一笔提前付款','付款按原计划执行','一笔回款延期'],
 ['采购','下一轮设备采购评审','关键设备获得优先交货','中选方退出交付','获得备用设备','采购进度基本不变','一件设备晚到'],
 ['维护','维护窗口联合排查','主要设施提前恢复运行','发现系统性故障需大修','部分设施先恢复','维护按原排期完成','个别检修延长'],
 ['人员','新一批技术人员考核','关键岗位全部提前到岗','关键团队离任并推迟项目','补足少数技术岗位','人员安排无明显变化','一个小组推迟到岗'],
 ['周转','仓配网络重新排期','周转效率显著提升','仓配瓶颈拖累交付','少量库存提前周转','周转天数符合预期','短期积压略增']
];
const contextual=issuers.flatMap(([symbol,name,,,product],i)=>beats.map(([label,open,up,down,small,flat,loss],j)=>{
 const mag=.044+((i*3+j*5)%6)*.005, sign=[.009,.013,-.015,-.013,.011,-.011,.008,-.012,.007,-.009][j];
 return {id:'company-'+symbol+'-'+j,label,scope:[symbol],open:[product+' · '+open,name+'正在更新「'+product+'」的'+label+'安排，细节待正式公告。',sign],
  next:[[product+' · '+up,name+'确认安排改善，短期预期上调。',mag],[product+' · '+down,name+'披露安排受阻，短期预期下调。',-mag*1.07]],
  middle:[product+' · '+small,product+' · '+flat,product+' · '+loss]};
}));
const solvency=issuers.map(([symbol,name,,,product])=>({
 id:'solvency-'+symbol,label:'债务',scope:[symbol],bankruptcy:true,thin:.52,
 open:[product+' · 债务审查',name+'的近期偿债压力上升。交易所提示，若重组失败可能破产退市。',-.026],
 next:[['债权人同意重组',name+'获准继续经营，重新安排到期债务。',.063],['债务重组失败',name+'无法继续经营，进入破产退市程序。',-.086]],
 middle:['部分债务获展期','偿债安排基本不变','重组方案缩水']
}));
const breaking=[
 ['storm','*','潮汐警报升级','潮位已降，恢复常规运营','强潮造成多个场站立即停运'],
 ['harbor','602 607','外海主航道通报','主航道恢复通航','航道临时封闭并分流船舶'],
 ['power','604 608','备用电源通报','备用电力全量接入','部分片区切换失败'],
 ['fuel','602 604','燃料批发价跳变','到岸燃料价大幅回落','主要燃料合约价格跃升'],
 ['recall','605 601','紧急货品核查','涉事货品排除本地批次','本地供应多批货品立即下架'],
 ['orders','606 610','近海站点增补','两家拿到大额追加采购','原追加采购被撤销'],
 ['plant','603 609','设施异常复核','核验排除重大影响','事故导致关键区域停工'],
 ['crew','607 602','海上救援协调','救援结束，停泊船集中恢复','备用船投入救援，商运削减'],
 ['lines','610','离岸线路回执','线路已恢复，额外流量转入','离岸关键线路中断'],
 ['retail','605','零售需求跳变','临时订单高于预测','连锁商户取消大批采购'],
 ['water','609 601','海域水质快报','检测改善，可恢复作业','异常指标超阈值，作业区缩减'],
 ['mines','603','矿料现货异动','紧急增补订单推高出货','采购取消形成库存压力'],
 ['bid','606 608','联合投标提前放榜','合同直接落地并扩规模','联合投标失利'],
 ['traffic','602 605','客运临时调度','临时加开航次且预订充足','人流改道，门店缩减'],
 ['confidence','*','鲸湾订单快报','多行业订单同步回升','多行业同时下调经营预期'],
 ['depth','*','盘口深度紧急调档','补入做市库存','报价骤减并扩大价差'],
 ['dock','607','船坞产能变更','大型船坞提前投产','大型维修坞因故停用'],
 ['charge','608','储能调度指令','获得临时备用电力采购','备用储能单被取消'],
 ['patent','606 609','专利争议裁定','核心专利权立即恢复','核心权利受限'],
 ['grid','604 610','公共线路处理','线路修复快于估计','供电和通信线路同时受损'],
 ['shipment','601 603','出口货运紧急结果','主要货船顺利启航','关键出口货物未获放行'],
 ['funding','*','临时周转额度','市场周转额度增加','多行业周转额度突然收紧'],
 ['sample','609','抽检结果提前发布','重点项目复核通过','关键项目复检不合格'],
 ['festival','605 607','港口节庆变更','增开航展与临时展位','主会场活动被取消']
];
const shockMiddle={
 storm:['部分低洼场站解除警戒','警报级别维持、场站照常运营','少数临海作业点暂停'],
 harbor:['小型船舶获准先行','原有绕行安排继续执行','一条辅助航道被限速'],
 power:['一个片区提前接通备用电源','按原定负荷切换','个别站点只能低负荷运行'],
 fuel:['短期燃料单价小幅下调','合约价基本持平','部分供应商上调附加费'],
 recall:['首批抽样排除质量异常','核查范围不扩大','一个批次暂停售卖'],
 orders:['确认一个小站点采购','本期采购计划保持原规模','少数站点采购推迟'],
 plant:['受影响设施局部恢复','现场核验未改变排产','一条辅助生产线停工'],
 crew:['一条备用航线恢复接单','救援调度不影响既定航次','一批商运航次顺延'],
 lines:['备用线路补回部分带宽','线路按原容量运行','部分跨区通信延迟'],
 retail:['追加一小批周末备货','临时订单量接近日常','少数门店削减补货'],
 water:['一个作业区解除限制','监测结果维持原区间','少数近岸作业点暂缓开放'],
 mines:['补到一笔短单','矿料交割按原排期','个别现货订单减量'],
 bid:['拿到一个次要标段','仅公布名单、金额不变','一个配套标段落选'],
 traffic:['增开一班客船','保留原有调度','一处客流入口临时关闭'],
 confidence:['几个板块新增短单','总体接单量与预期持平','少数板块下调订单指引'],
 depth:['做市商补回部分挂单','报价短暂变薄后恢复','部分股票价差扩大'],
 dock:['一处小型维修泊位开放','船坞产能沿用原计划','少数维修批次顺延'],
 charge:['追加少量备用容量','调度量和原计划一致','一笔备用容量订单被缩减'],
 patent:['一项附属权利恢复','继续核查，原专利范围不变','一项附属权利暂不可用'],
 grid:['一条支线先恢复','调度期间服务范围不变','少数片区出现短时中断'],
 shipment:['少量货物提前装船','主要出货保持原安排','一批货物延后放行'],
 funding:['少数企业获临时额度','各行业额度维持不变','部分授信暂时收紧'],
 sample:['一处试点提前通过复核','抽检达标率接近预期','个别样本需要补检'],
 festival:['加开一场小型展演','节庆档期与票量维持','个别展位缩短开放时间']
};
const sectorOf=new Map(issuers.map(([symbol,,sector])=>[symbol,sector]));
const shocks=breaking.map(([id,scope,title,up,down],i)=>{
 const ids=scope.split(' '), sectors=scope==='*'?undefined:[...new Set(ids.map(x=>sectorOf.get(x)))];
 return {id:'shock-'+id,label:'突发',scope:ids,sectors,open:[title,'',0],
  next:[[up,'最新通报确认：'+up+'。',.067+(i%4)*.006],[down,'最新通报确认：'+down+'。',-.071-(i%4)*.006]],
  middle:shockMiddle[id],thin:id==='depth'?.37:undefined};
});

return {contextual, solvency, shocks};
})();
modules['sector-events'] = (() => {
const {issuers} = modules['issuers'];
const topics={
 养殖:'苗种验收|优良苗种获准扩投|多批苗种质量不达标;饲料试配|投喂成本下降|配方失败返工;水温排查|控温调试成功|高温影响成活率;苗圃轮养|新轮养计划通过|主池需休养整季;出货检疫|获准跨区出货|检疫失败暂停出货',
 航运:'靠泊分配|获得高峰时段|关键航次限泊;绕行评估|新航线缩短航程|绕行增耗延期;班次调度|热门航班获准加班|多批班次取消;船只安全复核|获快速通关|关键船只停航整改;运费协议|锁定高价长期运单|主要客户不续约',
 资源:'钻探回样|找到富集矿层|样区不具开采价值;采区测绘|新增开采范围|部分采区划入禁采线;筛分测试|出成率明显提升|杂质超标影响出货;夜班安检|恢复夜班开采|安全整改压缩产量;矿料投标|获得重点工程订单|工程方取消主标段',
 能源:'储备机组验证|备用容量通过考核|主要机组输出不稳;电力长协|签下高负荷长期订单|重要用电协议终止;峰谷切换|错峰后成本降低|峰值故障增加补电成本;潮汐并网|完成并网验收|接入延期;备件质检|关键备件合格到货|备件不合格延迟检修',
 消费:'试吃试销|主打产品销量超预期|核心品类被下架;仓店排期|新商圈签约|商圈变化导致门店取消;节庆备货|预订带动全线补货|退单导致库存积压;品质溯源|溯源检查全部通过|多批次需召回;门店租约|主要门店租金下降|核心门店租约终止',
 科技:'误差校准|达到商业化目标|精度问题导致订单延期;固件评审|通过评审并接升级单|兼容问题暂停升级;样机寿命|寿命超过预期|寿命不足重新设计;器件采购|拿到关键器件优先供应|核心器件断供;部署复核|首批稳定并扩区|故障率偏高暂停扩区',
 制造:'设备厂验|主设备提前交付|核心产线试机失败;工艺认证|通过高标准认证|工艺不稳定需复查;车间安检|恢复高负荷生产|安全整改限制产量;零件议价|锁定关键零件低价|供应商提高关键零件报价;保养订单|获得批量维修单|客户退回维修方案',
 储能:'循环寿命|循环寿命超过目标|循环衰减超标;温度实验|冷启动和高温测试均通过|高温安全性能未达标;多舱并联|多个储能舱完成联调|并联系统返工;材料抽验|材料达到量产要求|材料不合格导致停产;峰时调度|获得备用容量长约|容量测试失败失单',
 环保:'排口样本|关键指标改善并复工|复检失败进入整改;过滤材料|耗材回收率明显提升|过滤材料寿命不达标;净化试点评审|试点扩至外海|原试点无法验收;碳耗台账|运行能耗下降获新增订单|能耗超标导致采购削减;回收配额|获得新增配额|配额收紧并取消一批许可',
 通信:'链路冗余|备份链路切换稳定|切换失败影响站点;设备组网|完成组网并扩建新站|组网不兼容需重新部署;覆盖评估|覆盖范围超计划|关键区域出现盲点;频段审核|额外频段获批|原频段临时限用;应急站验收|应急站点投运|主要基站不合格',
 物流:'仓容审计|新增仓容投入运营|主要中转仓需停用;温控抽查|冷链稳定率超预期|温控异常导致退货;末端试跑|签收速度明显提升|试跑失败多站延期;周转箱核验|包装复用率提升|新周转箱材料不合格;配送议价|多家商户签长期合同|主要客户削减配送预算',
 文旅:'旺季预订|旺季预订量明显增长|取消率超过预期;展演验收|新场地提前开放|验收延迟取消活动;观潮通道|观潮线路重新开放|主要通道临时封闭;票务测试|票务渠道扩张|合作平台暂停售票;夜游审批|增加夜间活动|夜游容量受限',
 基建:'基础承载|复测通过提前施工|承载不足重新设计;施工窗口|获得连续施工窗口|窗口取消需重排;增补清单|确认追加工程量|增补预算削减;隐蔽工程|隐蔽工程验收通过|返工关键施工段;工期复盘|交付提前获奖励|主要工序滞后被扣款'
};
const industryStories=issuers.flatMap(([symbol,name,sector,,product],i)=>topics[sector].split(';').map((line,j)=>{
 const [title,up,down]=line.split('|'),subject=product+' · '+title;
 return {id:'sector-company-'+symbol+'-'+j,label:sector,scope:[symbol],open:[subject,name+'正在核验「'+title+'」，结果会影响本期经营预期。',j%2?.009:-.012],
  next:[[up,name+'：'+up+'。',.047+((i*13+j*7)%19)/1000],[down,name+'：'+down+'。',-.054-((i*7+j*11)%21)/1000]],
  middle:[title+'：部分指标改善',title+'：总体符合原计划',title+'：局部安排延后']};
}));
const links=[
 [['航运','物流','制造'],'岛间运输联席调度','主要航路和仓库同步扩容','船期缩减且中转仓停收'],
 [['能源','储能','通信'],'夜港供能联合检查','备用能源与通信设备同步扩容','供能紧张造成多个站点延期'],
 [['文旅','消费','航运'],'鲸湾节庆客流计划','预订增长，零售和客运同步扩班','预订取消，场馆和班次缩减'],
 [['环保','养殖','资源'],'近海取样综合复核','多个作业区恢复经营','环境异常，多个作业区限产'],
 [['基建','资源','制造'],'公共设施集中采购','改造预算通过，设备订单放量','公共预算缩减，多标段撤回'],
 [['科技','通信','制造'],'海况监控设施升级','设备批量采购并投入使用','设备不兼容暂停部署'],
 [['消费','物流','养殖'],'生鲜冷链旺季排期','需求旺盛，多个环节追加订单','冷库能力下降，订单延期'],
 [['能源','环保','基建'],'节能设备评估','试点达标并扩大范围','评估失败，下一阶段不开工'],
 [['储能','科技','制造'],'备用设备联合测试','联调通过并新增订单','关键参数不合格，批次返工'],
 [['通信','文旅','消费'],'夜市数字票务计划','平台接入，多个商圈提前开放','试点未批，多处取消合作'],
 [['资源','航运','物流'],'原料进口排期修订','入港恢复，周转加速','抽查延长，卸货周转放缓'],
 [['科技','环保','养殖'],'海湾监测数据复核','水质与设备指标改善','监测异常，多处作业暂缓']
];
const sectorNetwork=links.map(([sectors,title,up,down],i)=>({id:'network-'+i,label:'行业联动',scope:[],sectors,
 open:[title,'涉及 '+sectors.join('、')+' 板块，核验结果待发布。',i%2?.014:-.016],
 next:[[up,title+'：'+up+'。',.058],[down,title+'：'+down+'。',-.062]],
 middle:[title+'：局部改善',title+'：总体符合预期',title+'：少数环节仍承压']}));

return {industryStories, sectorNetwork};
})();
modules['market-content'] = (() => {
const {contextual,solvency,shocks} = modules['market-expansion'];
const {industryStories,sectorNetwork} = modules['sector-events'];
const styles={
 trend:{label:'追涨客',note:'同时看短线和较长趋势，顺风时加码，转弱就卖。',names:['阿浪','飞鳍'],size:12},
 value:{label:'价值派',note:'结合估值与跌势，避开还在急跌的便宜股；价差太宽改挂限价。',names:['老贝','鲸算盘'],size:16},
 news:{label:'消息派',note:'优先交易最新公告涉及的标的。',names:['铃铛','小电报'],size:11},
 panic:{label:'恐慌盘',note:'跌势遇上卖盘变重会加快减仓，剧烈波动时缩小买单。',names:['小泡','露露'],size:9},
 reversal:{label:'逆向派',note:'等下跌回稳、买卖盘不再一边倒，再反向买入。',names:['礁叔','青螺'],size:14},
 scalp:{label:'短线客',note:'看短线反转提前止盈；价差宽时先挂单等价。',names:['闪虾','墨点'],size:7},
 sector:{label:'轮动派',note:'比较同行走势与当日强弱，从弱板块换到强板块。',names:['银鳍','环礁'],size:10},
 passive:{label:'挂单派',note:'挑深盘口挂单，价格没变时保留排队位置。',names:['慢慢','海螺叔'],size:12},
 cautious:{label:'避险派',note:'深度变薄或波动放大时减仓，平静时优先买较稳的股票。',names:['细沙','乌帽'],size:9},
 breakout:{label:'突破派',note:'突破近期高点还要看买盘是否接得住；买盘强时加仓。',names:['斑鲷','破浪'],size:10},
 basket:{label:'分散派',note:'优先补仓位里还没有的板块，再考虑同板块股票。',names:['三叶','长鳍'],size:8},
 fatigue:{label:'衰竭派',note:'急跌反弹后看买盘是否恢复，警惕假反弹。',names:['泡影','退潮'],size:11},
 hedge:{label:'对冲派',note:'持有强股时，优先在另一板块找有券、可成交的弱股做空。',names:['双锚','墨礁'],size:9},
 mean:{label:'均值派',note:'根据波动大小调整反向挂单门槛，避免在急跌中抄底。',names:['回声','折波'],size:9},
 depth:{label:'深度派',note:'看最接近成交价的买卖盘，避开远价挂单干扰。',names:['测深','潜针'],size:8},
 contra:{label:'反消息派',note:'公告揭晓后找反应过大的股票，做空前先查借券和盘口。',names:['逆潮','疑云'],size:8},
 eventrisk:{label:'事件避险派',note:'公开事件未决时减仓；盘口越薄，减得越多。',names:['先靠岸','避雨'],size:9},
 spread:{label:'窄价差派',note:'两侧都能成交才比较价差，优先在窄盘口排队。',names:['窄门','小缝'],size:7},
 shorttrend:{label:'顺势做空派',note:'跟随弱势借券做空，反弹有买盘或达到止盈目标就买回。',names:['暗流','落帆'],size:9},
 accumulator:{label:'分批建仓派',note:'低估时分批加仓，仓位变大后减小单笔，逢高分批卖。',names:['攒贝','慢潮'],size:8}
};
const reserves=['火鳍','拾贝','听潮','小沫','礁鸣','快梭','巡游','沉锚','冰壳','冲角','散沙','尾流','冷礁','砂纹','水铃','倒鳍','雾灯','刻度','深槽','扣贝'];
const cast=Object.entries(styles).flatMap(([style,c],i)=>[...c.names,reserves[i],reserves[i]+'·北',reserves[i]+'·东',reserves[i]+'·南'].map((name,variant)=>({id:variant?style+'-'+(variant+1):style,style,name,variant,...c})));

// 每个事件的数据包含公开首条公告与可能的后续。结局在揭晓时抽取。
const events=[
 {id:'shipping',label:'供应链',scope:['602','605'],open:['港口排队','鲸运码头到港货船积压，物流与零售的交付可能延迟。',-.025],next:[
  ['增开夜班','夜班泊位投入运营，积压开始缓解。',.055],['航道受阻','检测延长，港口预计延误再持续一段时间。',-.055]]},
 {id:'reef',label:'行业',scope:['601','605'],open:['养殖病害调查','珊瑚养殖场报告部分苗种异常，监管抽样中。',-.031],next:[
  ['检测通过','检查排除传染病，出货恢复。',.065],['隔离范围扩大','监管扩大隔离范围，部分供应短期减少。',-.074]]},
 {id:'tender',label:'项目',scope:['604','606'],open:['小镇招标传闻','新海底照明工程进入招标阶段，供应商尚未公布。',.028],next:[
  ['联合体中标','两家本地供应商进入正式合同名单。',.069],['招标延期','预算重新审核，本轮没有确定供应商。',-.066]]},
 {id:'ore',label:'供需',scope:['603','604'],open:['矿料走紧','贝壳矿带出货下降，能源设备的耗材报价上升。',.018],next:[
  ['新矿脉通过验收','新产线预计补上缺口，原料压力缓解。',.043],['补产未及预期','供应缺口继续，维修和采购成本上升。',-.066]]},
 {id:'earnings',label:'财报',scope:[],open:['财报预告','公司公布经营快报，最终利润将在正式财报中确认。',.016],next:[
  ['财报超预期','主营订单兑现，利润增速高于经营快报。',.083],['增收不增利','营收上涨，但成本抵消了利润增长。',-.081]]},
 {id:'tech',label:'研发',scope:['606'],open:['新品试运行','潮汐科技新一代潮位传感器进入公开试用。',.034],next:[
  ['测试结果达标','试用达到稳定性目标，开始接受批量订单。',.067],['返工公告','试用暴露校准问题，批量供货延期。',-.078]]},
 {id:'festival',label:'消费',scope:['605','602'],open:['鲸湾夜市预热','夜市开放预约，零售和运输需求预期上升。',.025],next:[
  ['客流超出预期','夜市延长营业时间，补货需求上升。',.057],['客流转弱','降雨影响到场率，商家临时缩减备货。',-.059]]},
 {id:'power',label:'能源',scope:['604','606'],open:['备用电源切换','水母电力检修主供电设施，短期供电成本上升。',-.026],next:[
  ['检修提前完成','主供电设施恢复，备用成本回落。',.052],['检修延长','设备老化超出预期，仍需使用备用电源。',-.063]]},
 {id:'audit',label:'监管',scope:[],halt:true,open:['异常波动核查','交易所暂停该股，撤回未成交单；核查结果发布后复牌。',0],next:[
  ['核查结束 · 复牌','未发现需要进一步处理的事项。',.029],['风险提示 · 复牌','公司披露经营压力，股票恢复交易。',-.055]]},
 {id:'weather',label:'全市',scope:['*'],open:['潮汐预警','强潮可能扰动小镇运输和正常营业。',-.017],next:[
  ['预警解除','潮位回落，小镇陆续恢复营业。',.038],['停运范围扩大','潮汐超过预期，多家企业调低短期营业计划。',-.048]]},
 {id:'policy',label:'全市',scope:['*'],open:['基础设施方案公示','小镇公布公共设施更新方案，项目预算待投票。',.014],next:[
  ['拨款通过','首批改造项目确定，相关需求上升。',.045],['预算缩水','拨款只通过一部分，开工节奏慢于预期。',-.039]]},
 {id:'contract',label:'订单',scope:[],open:['合作意向书','公司披露合作意向，协议尚未正式签署。',.027],next:[
  ['订单确认','双方签署供货协议，本季开始交付。',.059],['合作终止','双方未能就交付条款达成一致。',-.072]]},
 {id:'liquidity',label:'流动性',scope:['*'],thin:.42,open:['盘口降档','做市商公开缩小报价数量并扩大价差。限价单可能只成交一部分。',-.025],next:[
  ['报价逐步恢复','常规报价恢复，交易仍按盘口排队。',.022],['买方回补不足','报价恢复，市场下调对短期反弹的预期。',-.058]]},
 {id:'selloff',label:'减持',scope:[],thin:.55,open:['股东减持预披露','主要股东披露拟减持，做市报价暂时收缩。',-.044],next:[
  ['协议转让完成','减持主要通过协议交易完成，场内压力缓解。',.036],['场内抛压延续','披露显示更多股份将通过场内出售。',-.065]]},
 {id:'recall',label:'召回',scope:['601','605'],thin:.65,open:['批次暂停销售','零售端暂时下架部分货品，供应方正在确认范围。',-.037],next:[
  ['仅单一批次受影响','检查确认范围有限，其他批次恢复供应。',.039],['扩大召回','更多批次涉及，预计退货与处理费用上升。',-.067]]},
 {id:'contractloss',label:'订单',scope:['602','606'],open:['关键客户重选供应商','两家供应商的续约项目进入重新招标。',-.034],next:[
  ['部分合同保留','本地供应商保留了部分业务。',.025],['主要合同落空','最大一笔订单未能续签。',-.073]]},
 {id:'riskbid',label:'全市',scope:['*'],thin:.60,open:['资金收缩','虚拟市场资金转向观望，系统缩减做市深度。',-.031],next:[
  ['风险偏好回升','市场买卖价差恢复常态。',.031],['风险偏好仍偏低','流动性恢复，但市场对多个板块下调估值。',-.045]]},
 {id:'equipment',label:'事故',scope:['603','604'],thin:.65,open:['设备故障','共用设备故障，产线暂时减产，维护成本待定。',-.030],next:[
  ['备用设备投用','设备恢复，减产时间短于预期。',.032],['维修成本上调','维修时间延长，企业下调近期产量。',-.054]]},
 {id:'inventory',label:'库存',scope:['605'],open:['库存异常累积','海星百货披露存货升高，尚未公布清货折扣。',-.036],next:[
  ['库存清理见效','促销加快库存周转，折扣低于预期。',.037],['清货挤压利润','企业提高折扣，利润率承压。',-.051]]},
 {id:'competition',label:'竞争',scope:['601','606'],open:['新竞争者进场','外海企业推出同类产品，价格竞争升温。',-.025],next:[
  ['本地订单保持稳定','客户续约比例未明显下降。',.035],['竞争拖累报价','企业以降价保住部分订单。',-.045]]},
 {id:'routes',label:'运力',scope:['602','607'],thin:.65,open:['临时关闭外海航路','航线改道可能推高航运成本，相关船运与船厂股承压。',-.037],next:[['新航路获批','改道方案通过，额外成本缓和。',.048],['限行延长','监管延长限行，多份交付延期。',-.061]]},
 {id:'battery',label:'研发',scope:['604','608'],open:['储能联合测试','备用储能项目公布初测，尚未通过连续供电考验。',.032],next:[['完成连续测试','项目通过验收，两家企业进入正式合作。',.062],['未达供电标准','连续运行结果不合格，项目延期。',-.075]]},
 {id:'dye',label:'环保',scope:['609','603'],thin:.58,open:['排水指标复检','新抽样显示排水波动，企业等待复检。',-.037],next:[['复检无异常','核验排除污染来源，恢复正常经营。',.046],['整改期限公布','环保整改增加近期成本。',-.062]]},
 {id:'signal',label:'基建',scope:['610','606'],open:['近海通信方案征询','通信公司与设备方披露联合投标意向。',.027],next:[['部署进入首期','第一批站点签约。',.053],['标案重审','采购计划延后，暂无正式订单。',-.051]]},
 {id:'insurance',label:'成本',scope:['602','607'],open:['航运保单重新定价','保险机构更新下一批出海船只的承保条件。',-.012],next:[['保费显著回落','新安全记录换来长期折扣。',.061],['费率大幅上调','多条航线失去原有低费率。',-.067]]},
 {id:'data',label:'合规',scope:['610','606'],open:['数据服务整改通知','近海数据服务正在核验采集范围。',-.025],next:[['获得跨区运营许可','合规复核提前结束，企业新增运营区域。',.064],['停止部分数据服务','检查发现关键问题，相关合同暂缓执行。',-.077]]},
 {id:'robot',label:'设备',scope:['601','608'],open:['自动投喂设备试点','养殖端和储能端联合测试夜间作业。',.019],next:[['单位能耗显著下降','试点成效超过预期，扩展到多个养殖区。',.065],['关键零件批次不合格','设备返工，试点和订单同时暂停。',-.070]]},
 {id:'recycle',label:'环保',scope:['609','605'],open:['包装回收补贴草案','回收企业和零售门店等待补贴细则。',.012],next:[['全镇回收补贴落地','回收订单和门店改造需求明显增长。',.058],['补贴方案被撤回','本季准备投入无法得到补贴。',-.057]]},
 {id:'rescue',label:'运力',scope:['607','604'],thin:.70,open:['救援船维修排期','连续高强度出海后，多艘船等待维修。',-.020],next:[['维修集中订单确认','大批维修工作交给本地船厂和供电承包商。',.066],['干船坞突发停用','原有维修排期失效，部分订单转出。',-.069]]},
 {id:'patent',label:'研发',scope:['606','609'],open:['联合专利进入复核','两家公司的一项技术授权受到竞争者异议。',-.015],next:[['关键专利维持有效','复核保留核心保护范围，授权谈判恢复。',.072],['核心权利被撤销','相关许可的商业价值受到明显冲击。',-.073]]},
 {id:'export',label:'订单',scope:['601','603'],open:['外海采购团到访','采购团将同时考察苗种与矿料。',.017],next:[['签下年度采购协议','外海客户同意年度最低采购量。',.068],['采购团改签他处','主要意向订单全部流失。',-.063]]},
 {id:'inspection',label:'监管',scope:['603','609'],thin:.62,open:['联合安全检查','矿区与排水站进入例行联合检查。',-.023],next:[['取消预防性限产','检查通过，本季产量恢复。',.057],['整改延长且限产','检查发现重点问题，限产延续。',-.076]]},
 {id:'undersea',label:'基建',scope:['610','604'],open:['海底线路改造评标','供电与通信拟在同一窗口改造。',.016],next:[['改造提前开工','两个标段同日确认并获额外预算。',.063],['路由方案全部退回','项目重新设计，原开工计划取消。',-.060]]},
 {id:'supply',label:'供需',scope:['608','603'],open:['核心材料远期报价走高','储能材料供货商重新谈判。',-.020],next:[['锁定低价长期供货','两家企业签署长期供货和采购安排。',.055],['交付缺口扩大','现有订单无法覆盖排产，企业下调计划。',-.068]]},
 {id:'tourism',label:'消费',scope:['602','605'],open:['节假日客流预测修订','客运与门店收到一轮新的预订数据。',.015],next:[['订票和预订大幅超预期','假日加开航次，多地门店备货上调。',.063],['预订取消率攀升','多家门店和班次下调目标。',-.060]]},
 {id:'rates',label:'全市',scope:['*'],thin:.72,open:['鲸湾融资条件讨论','虚拟企业下一期周转成本面临调整。',-.018],next:[['周转资金成本大幅回落','多数行业可以较低成本续借。',.049],['融资条件明显收紧','多个行业压缩开支和采购计划。',-.059]]}
];
events.push(...contextual,...solvency,...industryStories,...sectorNetwork);

const middle={
 shipping:['增派少量拖轮','延误持平','部分货船继续等泊'],reef:['小范围苗种恢复','未调整出货指引','单区继续隔离'],tender:['保留一项小订单','仅更新招标日程','有一项采购延期'],ore:['现货供应小幅回补','库存没有明显变化','运输成本略增'],
 earnings:['利润略高于预告','财报符合预告','利润略低于预告'],tech:['增加一个试用点','试用指标基本达标','少量设备返修'],festival:['晚场小幅增开','客流符合预期','临时缩减一个场次'],power:['部分机组提前并网','检修按原计划进行','一组备件晚到'],
 audit:['补充披露后复牌','核查无新增事项','关注个别经营指标'],weather:['部分航班恢复','营业时间维持不变','沿岸部分站点停运'],policy:['小范围试点通过','保留原有预算','分期建设规模缩减'],contract:['确认一笔试单','双方继续商谈','签约时间小幅顺延'],
 liquidity:['部分报价深度回补','常规报价按时恢复','反弹时买盘略少'],selloff:['减持上限小幅收窄','减持计划照常','场内转让比例略高'],recall:['提前恢复少量货品','下架范围维持','延长少数货架停供'],contractloss:['续约一个小项目','续约范围大体相同','部分订单份额下降'],
 riskbid:['个别行业资金回流','资金流向变化不大','部分板块资金再缩减'],equipment:['更换一组备件后恢复','故障处理符合估计','一条产线仍有缺口'],inventory:['库存周转小幅加快','清货规模符合预期','个别品类折扣加深'],competition:['拿回少量存量订单','市场份额基本不变','部分客户转投外海'],
 routes:['短航线先恢复','按原改道计划运行','一条备用航线受限'],battery:['通过一个子测试','测试按原排期继续','一个子项目顺延'],dye:['少量排水口恢复','复检结果接近原值','个别排水口需要整修'],signal:['确定一个示范站','继续征求方案','采购批次小幅缩减'],
 insurance:['部分保单小幅降费','续期保费基本持平','高风险航线略有加费'],data:['恢复一项数据服务','合规复核按计划继续','单个区域暂缓开通'],robot:['补充一处低能耗试点','不调整设备部署范围','个别投喂器延期更换'],recycle:['个别门店拿到补贴','补贴额度未变','试点门店减少'],
 rescue:['确认两笔小额维修','现有维修排期继续','部分维修交付顺延'],patent:['一条附属权利获保留','专利保护范围基本不变','部分附属权利被收窄'],export:['确认小批量出口','采购团尚未下单','个别品类被取消'],inspection:['恢复一条辅助产线','检查未改变排产','增设一处复检点'],
 undersea:['确定一段示范路线','改造继续排队','一处线路调整延期'],supply:['获得一批补充材料','签约量基本不变','原料交付晚一批'],tourism:['增开一个小班次','预订与常态相近','取消少数夜间航次'],rates:['个别行业融资放宽','企业周转成本总体持平','部分行业周转成本略升']
};
const outcomeLabels=['大幅利好','小幅利好','中性','小幅利空','大幅利空'];
function eventOutcomes(e){
 const [great,bad]=e.next, [small,neutral,loss]=e.middle||middle[e.id], resume=e.halt?' · 复牌':'';
 return [great,[small+resume,'有一定改善，幅度有限。',great[2]*.34],[neutral+resume,'公布结果与常规预期接近，事件不额外上调或下调估值。',0],[loss+resume,'出现局部压力，影响范围有限。',bad[2]*.34],bad]
  .map((story,i)=>({story,label:outcomeLabels[i],weight:[12,22,30,24,12][i]}));
}
function drawOutcome(e,rng){
 let n=rng()*100;for(const x of eventOutcomes(e)){n-=x.weight;if(n<0)return x;}
 return eventOutcomes(e).at(-1);
}

function botIntent(actor,info,recent,rng){
 const fast=!actor.variant, sorted=(f,a=info)=>[...a].sort((x,y)=>f(y)-f(x)), held=info.filter(i=>i.q>0), choose=(a,side,passive=false,scale=1)=>a?{item:a,side,passive,scale}:null;
 const strong=sorted(i=>i.m)[0], weak=sorted(i=>-i.m,held)[0], favorite=info.find(i=>i.s.id===(actor.variant?'605':'602'))||info[0];
 const shortable=i=>!i.q&&i.borrow>0&&i.bidDepth>=5;
 const covered=new Set(held.map(i=>i.s.sector));
 switch(actor.style){
  case 'trend':return weak&&(weak.m<-(fast?.008:.012)||weak.short<-.006&&weak.slow<0)?choose(weak,'sell'):strong.m>(fast?.003:.006)&&strong.slow>-.005?choose(strong,'buy',false,strong.short>0?1.25:.7):null;
  case 'value':{const pricey=sorted(i=>-i.v,held)[0],cheap=sorted(i=>i.v+i.short*.45,info.filter(i=>i.short>-.006&&i.liq>=.65))[0];return pricey?.v<-.024?choose(pricey,'sell'):cheap?.v>(fast?.016:.027)?choose(cheap,'buy',cheap.spread>.025):null;}
  case 'news':{
   if(!recent||recent.sentiment===0)return null;
   const affected=info.filter(i=>(recent.symbols||[recent.symbol]).includes(i.s.id));
   if(recent.stage==='待确认'&&actor.variant===1)return null;
   return recent.sentiment>0?choose(sorted(i=>i.m,affected)[0],'buy'):choose(sorted(i=>i.q,affected.filter(i=>i.q))[0],'sell');
  }
  case 'panic':{const stress=held.find(i=>i.short<-.004&&i.imbalance<-.16);return stress?choose(stress,'sell',false,1.4):weak?.m<-(fast?.004:.008)?choose(weak,'sell'):rng()<(fast?.42:.25)&&strong.m>0?choose(strong,'buy',false,strong.volatility>.007?.65:1):null;}
  case 'reversal':{
   const rebound=sorted(i=>-i.m+i.short*.5,info.filter(i=>i.m<-(fast?.011:.018)&&i.short>0&&i.imbalance>-.3))[0],hot=sorted(i=>i.m,held)[0];
   return hot?.m>.025?choose(hot,'sell'):choose(rebound,'buy');
  }
  case 'scalp':{
   const exit=held.find(i=>i.pnl>(fast?.038:.055)||i.pnl<-(fast?.035:.049)||i.pnl>0&&i.short<-.005);
   return exit?choose(exit,'sell'):!held.length&&strong.short>.003&&strong.askDepth?choose(strong,'buy',strong.spread>.025,.8):null;
  }
  case 'sector':{
   const score=i=>i.day*.55+i.sectorMove*.8+i.m*.25;
   const lead=sorted(score)[0],lag=sorted(i=>-score(i),held)[0];
   return lag&&lead.s.sector!==lag.s.sector&&score(lead)-score(lag)>.018?choose(lag,'sell'):score(lead)>.004?choose(lead,'buy'):null;
  }
  case 'passive':{
   const target=held.length?sorted(i=>i.pnl,held)[0]:sorted(i=>i.bidDepth+i.askDepth,info.filter(i=>i.spread>0&&i.spread<.03))[0]||favorite;
   return choose(target,held.length&&(target.pnl>.018||target.q>35)?'sell':'buy',true);
  }
  case 'cautious':{
   const thin=held.find(i=>i.liq<.7||i.volatility>.013&&i.bidDepth<25), quiet=sorted(i=>-i.volatility-Math.abs(i.m)*.25,info.filter(i=>i.liq>=.95&&i.v>0))[0];
   return thin?choose(thin,'sell'):choose(quiet,'buy',true);
  }
  case 'breakout':return weak?.m<-.014?choose(weak,'sell'):strong.breakout&&strong.short>.002&&strong.imbalance>-.23?choose(strong,'buy',false,strong.imbalance>.18?1.3:1):null;
  case 'basket':{
   const expensive=held.find(i=>i.pnl>.045),candidates=info.filter(i=>!i.q&&i.liq>=.65),missing=sorted(i=>i.v,candidates.filter(i=>!covered.has(i.s.sector)))[0]||sorted(i=>i.v,candidates)[0];
   return expensive?choose(expensive,'sell'):held.length<(fast?3:4)?choose(missing,'buy'):null;
  }
  case 'fatigue':{
   const trap=held.find(i=>i.m>.018&&i.short<-.002), rebound=sorted(i=>-i.m+i.imbalance*.008,info.filter(i=>i.m<-.008&&i.short>.002&&i.liq>=.65&&i.bidDepth>=8))[0];
   return trap?choose(trap,'sell'):choose(rebound,'buy',true);
  }
  case 'hedge':{const weakAll=sorted(i=>-i.m,info.filter(i=>shortable(i)&&!i.shortQty&&i.liq>=.65&&!covered.has(i.s.sector)))[0];return held.length&&weakAll?.m<-.013?choose(weakAll,'short'):!held.length&&strong.m>.003?choose(strong,'buy'):null;}
  case 'mean':{const high=sorted(i=>i.mean,held)[0],low=sorted(i=>-i.mean,info.filter(i=>i.short>-.008&&i.mean<-Math.max(.010,i.volatility*1.8)))[0];return high?.mean>.014?choose(high,'sell'):choose(low,'buy',true);}
  case 'depth':{const heavy=sorted(i=>i.imbalance,info.filter(i=>i.bidDepth>=12))[0],light=sorted(i=>-i.imbalance,held)[0];return light?.imbalance<-.18?choose(light,'sell'):heavy?.imbalance>.10?choose(heavy,'buy',true):null;}
  case 'contra':{const affected=recent&&info.filter(i=>(recent.symbols||[recent.symbol]).includes(i.s.id));const t=affected&&sorted(i=>Math.abs(i.m),affected)[0];return t&&recent.stage==='已揭晓'?(recent.sentiment<0&&t.m<-.012&&t.short>-.009?choose(t,'buy'):recent.sentiment>0&&t.m>.016&&(t.q||shortable(t))?choose(t,t.q?'sell':'short'):null):null;}
  case 'eventrisk':{const exposed=held.find(i=>i.pending),calm=sorted(i=>i.v-i.volatility,info.filter(i=>!i.pending&&i.liq>=.8))[0];return exposed?choose(exposed,'sell',false,exposed.liq<.8?1.45:1):calm?.v>.005?choose(calm,'buy',true):null;}
  case 'spread':{const best=sorted(i=>-i.spread-i.volatility*.25,info.filter(i=>i.spread>0&&i.bidDepth&&i.askDepth))[0],exit=held.find(i=>i.pnl>.024);return exit?choose(exit,'sell',true):best?.spread<.03?choose(best,'buy',true):null;}
  case 'shorttrend':{const exit=info.find(i=>i.shortQty&&(i.shortPnl>.045||i.short>.006&&i.imbalance>.1));const weakAll=sorted(i=>-i.m,info.filter(i=>shortable(i)&&i.liq>=.55&&i.short<.003))[0];return exit?choose(exit,'cover'):weakAll?.m<-.010?choose(weakAll,'short'):null;}
  case 'accumulator':{const rich=held.find(i=>i.pnl>.033),cheap=sorted(i=>i.v,info.filter(i=>i.q<32&&i.short>-.009))[0];return rich?choose(rich,'sell',false,.7):cheap?.v>.003?choose(cheap,'buy',cheap.q>18,cheap.q>18?.5:cheap.v>.03?1.25:1):null;}
  default:return null;
 }
}

return {styles, cast, events, eventOutcomes, drawOutcome, botIntent, shocks};
})();
modules['engine'] = (() => {
const {randomBytes,randomUUID,mkdirSync,readFileSync,writeFileSync,renameSync,dirname} = modules['browser-storage'];
const {cast,styles,events,shocks,botIntent,drawOutcome} = modules['market-content'];
const {issuers: names,openingRoster} = modules['issuers'];
const {publicProspectus} = modules['ipo-prospectus'];
const DAY=600000,TICK=10000,DAYS=144,START=1000000,DRAGON='dragon';
const OUTCOME_CHOICES=['大幅利好','小幅利好','中性','小幅利空','大幅利空'];
const maker='maker', MAX_Q=1000, CAP=START*.30, limit=(x,a,b)=>Math.min(b,Math.max(a,x));
const carryFeeBudget=carry=>carry>0?Math.min(10000,Math.max(1,Math.floor(carry/4))):0;
const feeDiscount=(gross,budget)=>Math.min(Math.max(0,budget||0),Math.floor(gross/2));
const eventById=new Map(events.map(e=>[e.id,e]));
const companyEventCounts=new Map(names.map(([id])=>[id,events.filter(e=>e.scope.length===1&&e.scope[0]===id).length]));
const pnlParts=['realized','floating','fees','delisting'];
const makeUser=(id,name,kind,cash=START)=>({id,name,kind,cash,baseline:cash,hold:{},short:{},fees:0,token:null,
 ...(kind==='群友'?{pnlLedger:{realized:0,delisting:0,unallocated:0},dayStart:{value:cash,fees:0,fills:0},dayLog:[],fills:0}:{})});
function settleHumans(rows,closed){
 const traders=rows.filter(u=>u.kind==='群友'&&u.fees>0).sort((a,b)=>b.pnl-a.pnl||a.fees-b.fees||a.name.localeCompare(b.name,'zh'));
 const slots=Math.floor(traders.length/10);
 const positive=traders.filter(u=>u.pnl>0).slice(0,slots);
 return {closed,traders:traders.length,slots,positive:positive.map(u=>u.name),results:closed?traders.map(u=>({name:u.name,pnl:u.pnl,rawPnl:u.rawPnl??u.pnl,settled:u.pnl<0||positive.includes(u)?u.pnl:0,carry:positive.includes(u)?Math.max(0,(u.value??START+u.pnl)-START-(u.dungeonDeposits||0)):0})):[]};
}
function makeStock([id,name,sector,p],i,now,marketMaker,ipo=false){
  const candles=Array.from({length:32},(_,j)=>{const o=p+Math.round(Math.sin(j/6+i)*p*.053+(j-31)*p*.0009),c=p+Math.round(Math.sin((j+1)/6+i)*p*.053+(j-30)*p*.0009);return {t:now-(32-j)*TICK,o,c,h:Math.max(o,c)+((j*11+i*5)%13+3),l:Math.min(o,c)-((j*7+i*3)%11+3)};});
  const ref=ipo?p:candles.at(-1).c;marketMaker.hold[id]={q:2400,cost:2400*ref};
  return {id,name,sector,ref,prev:ref,anchor:ref,candles:ipo?[]:candles,listedAt:ipo?now:null,halt:0,last:null,vol:0,impulse:0};
}
function fresh(now,rng,openingIds,tickMs) {
 const users=Object.fromEntries([makeUser(maker,'鱼缸做市','做市商',16000000),makeUser(DRAGON,'龙娘','模型玩家'),...cast.map(x=>makeUser(x.id,x.name,x.label))].map(u=>[u.id,u]));
 const stocks=openingRoster(rng,openingIds).map((x,i)=>makeStock(x,i,now,users[maker]));
 return {v:1,tickMs,settlementEdition:1,settlementMark:1,season:1,started:now,at:now,tick:0,seq:0,revision:0,stocks,opening:stocks.map(s=>s.id),listed:stocks.map(s=>s.id),delisted:[],ipoQueue:[],ipoAt:24+Math.floor(rng()*23),users,orders:[],trades:[],humanTape:[],forecasts:{},news:[],events:[],eventAt:1,eventBag:[],archives:[],burn:0,totalVolume:0,volumeComplete:true,reports:[],dayStats:{day:1,volume:0,fees:0,human:[],partial:false},grants:Object.values(users).reduce((s,u)=>s+u.cash,0),dragon:{enabled:false,status:'等待模型',calls:0,lastTick:-100,history:[]}};
}
const durable=(file,body)=>{mkdirSync(dirname(file),{recursive:true});writeFileSync(file+'.tmp',body,{flush:true});renameSync(file+'.tmp',file);};
function createMarket({file,clock=Date.now,dayMs=DAY,seasonDays=DAYS,tickMs=TICK,bots=true,rng=Math.random,openingIds,realm='',persist=durable,commissionBps=100,sellTaxBps=0,positionLimit=CAP}={}) {
 const fee=(p,q,side='buy')=>Math.ceil(p*q*commissionBps/10000)+(side==='sell'?Math.ceil(p*q*sellTaxBps/10000):0);
 const reserve=p=>p+fee(p,1);
 let state;
 try{state=file?JSON.parse(readFileSync(file,'utf8')):fresh(clock(),rng,openingIds,tickMs);if(state.v!==1)throw Error('账本版本不支持');}catch(e){if(e.code!=='ENOENT')throw e;state=fresh(clock(),rng,openingIds,tickMs);}
 function write(){
  const next=state.revision+1;
  if(file)try{persist(file,JSON.stringify({...state,revision:next}));}
  catch(cause){const e=Error('账本保存失败，操作未生效',{cause});e.code='MARKET_STORAGE_UNAVAILABLE';throw e;}
  state.revision=next;
 }
 function commit(operation){
  const before=typeof structuredClone==="function" ? structuredClone(state) : JSON.parse(JSON.stringify(state));
  try{const result=operation();write();return result;}
  catch(e){state=before;throw e;}
 }
 let upgraded=false;
 if(state.realm!==undefined&&state.realm!==realm)throw Error('市场账本所属房间不匹配');
 if(state.realm===undefined){
  if(realm&&Object.values(state.users).some(u=>u.kind==='群友'))throw Error('游客试玩账本不能直接改成群账本');
  state.realm=realm;upgraded=true;
 }
 if(!Array.isArray(state.events)){state.events=[];state.eventAt=state.tick+1;state.eventBag=[];state.archives=[];upgraded=true;}
 if(state.riskEdition!==1){state.riskEdition=1;if(state.eventBag.length)state.eventBag=[...new Set([...state.eventBag,...events.slice(-12).map(e=>e.id)])];upgraded=true;}
 if(state.eventEdition!==1){state.eventEdition=1;if(state.eventBag.length)state.eventBag=[...new Set([...state.eventBag,...events.slice(-12).map(e=>e.id)])];upgraded=true;}
 if(state.breakingEdition!==1){state.breakingEdition=1;state.shockAt=state.tick+14;state.shockBag=[];state.shockLiquidity=[];if(state.eventBag.length)state.eventBag=[...new Set([...state.eventBag,...events.filter(e=>e.id.startsWith('company-')).map(e=>e.id)])];upgraded=true;}
 if(state.sectorEdition!==1){
  state.sectorEdition=1;
  const ids=new Set(state.stocks.map(s=>s.id));
  if(state.eventBag.length)state.eventBag=[...new Set([...state.eventBag,...events.filter(e=>(e.sectors&&state.stocks.some(s=>e.sectors.includes(s.sector)))||(e.id.startsWith('sector-company-')&&ids.has(e.scope[0]))).map(e=>e.id)])];
  upgraded=true;
 }
 if(state.settlementEdition==null){state.settlementEdition=Object.values(state.users).some(u=>u.kind==='群友'&&u.fees>0)?0:1;upgraded=true;}
 if(state.settlementMark==null){state.settlementMark=Object.values(state.users).some(u=>u.kind==='群友'&&u.fees>0)?0:1;upgraded=true;}
 if(!Array.isArray(state.listed)){state.opening=state.stocks.map(s=>s.id);state.listed=[...state.opening];state.delisted=[];state.ipoAt=state.tick+12;upgraded=true;}
 if(!Array.isArray(state.ipoQueue)){state.ipoQueue=[];upgraded=true;}
 if(!state.forecasts){state.forecasts={};state.humanTape=state.trades.filter(t=>[t.buyer,t.seller].some(id=>state.users[id]?.kind==='群友')).slice(0,30);upgraded=true;}
 if(!state.dayStats){
  state.totalVolume=state.stocks.reduce((n,s)=>n+s.vol,0)+state.delisted.reduce((n,s)=>n+(s.vol||0),0);
  state.volumeComplete=state.delisted.every(s=>Number.isFinite(s.vol));
  const day=1+Math.floor((state.at-state.started)/dayMs),from=state.started+(day-1)*dayMs;
  const recent=state.trades.filter(t=>t.t>=from);
  state.reports=[];state.dayStats={day,volume:recent.reduce((n,t)=>n+t.qty,0),fees:recent.reduce((n,t)=>n+t.fb+t.fs,0),human:[...new Set(recent.flatMap(t=>[t.buyer,t.seller]).filter(id=>state.users[id]?.kind==='群友'))],partial:state.trades.length>=350&&state.trades.at(-1)?.t>=from};
  upgraded=true;
 }
 const oldInterval=state.tickMs??6000;
 const establish=(x,k)=>{if(x[k]&&x[k+'At']==null){x[k+'At']=state.at+(x[k]-state.tick)*oldInterval;upgraded=true;}};
 for(const q of state.ipoQueue)establish(q,'due');
 for(const e of state.events)establish(e,'due');
 for(const n of state.news){establish(n,'due');establish(n,'ipoDue');}
 if((state.tickMs??6000)!==tickMs){
  const scale=(state.tickMs??6000)/tickMs;
  const time=t=>Number.isFinite(t)&&t>state.tick?state.tick+Math.max(1,Math.ceil((t-state.tick)*scale)):t;
  state.eventAt=time(state.eventAt);state.shockAt=time(state.shockAt);state.ipoAt=time(state.ipoAt);
  if(state.regime)state.regime.until=time(state.regime.until);
  for(const s of state.stocks)s.halt=time(s.halt);
  for(const s of state.stocks){s.borrowUntil=time(s.borrowUntil);s.shellAt=time(s.shellAt);}
  for(const q of state.ipoQueue)q.due=time(q.due);
  for(const run of state.events)run.due=time(run.due);
  for(const run of state.shockLiquidity||[])run.until=time(run.until);
  for(const n of state.news){if(n.due)n.due=time(n.due);if(n.ipoDue)n.ipoDue=time(n.ipoDue);}
  upgraded=true;
 }
 if(state.tickMs!==tickMs){state.tickMs=tickMs;upgraded=true;}
 if(!state.closed&&state.started+dayMs*seasonDays>clock()){
  for(const a of cast)if(!state.users[a.id]){
   const used=Object.values(state.users).some(u=>u.name===a.name);
   state.users[a.id]=makeUser(a.id,used?a.name+'·人机':a.name,a.label);state.grants+=START;upgraded=true;
  }
 }
 const get=id=>state.users[id];
 const stock=id=>state.stocks.find(s=>s.id===id);
 const left=()=>state.closed?0:Math.max(0,state.started+dayMs*seasonDays-clock());
 const open=(id,s)=>state.orders.filter(o=>(!id||o.user===id)&&(!s||o.symbol===s));
 const bands=s=>[Math.ceil(s.prev*.88),Math.floor(s.prev*1.12)];
 const liquidity=s=>Math.min(1,...state.events.filter(e=>e.symbols.includes(s.id)).map(e=>eventById.get(e.type)?.thin??1),...(state.shockLiquidity||[]).filter(e=>e.until>state.tick&&e.symbols.includes(s.id)).map(e=>e.thin));
 const shortAt=(id,s)=>get(id).short?.[s];
 const margin=id=>Object.values(get(id).short||{}).reduce((sum,x)=>sum+x.margin,0);
 const borrowFree=s=>stock(s)?.borrowUntil>state.tick?0:900-Object.values(state.users).reduce((n,u)=>n+(u.short?.[s]?.q||0),0)-open(null,s).filter(o=>o.intent==='short').reduce((n,o)=>n+o.qty,0);
 const frozen=id=>open(id).reduce((sum,o)=>sum+o.qty*(o.reserve??(o.side==='buy'?(id===maker?o.price:reserve(o.price)):0)),0);
 const cashFree=id=>get(id).cash-margin(id)-frozen(id);
 const locked=(id,s)=>open(id,s).reduce((n,o)=>n+(o.side==='sell'&&o.intent!=='short'?o.qty:0),0);
 const holding=(id,s)=>get(id).hold[s]?.q||0;
 const equity=u=>u.cash+state.stocks.reduce((a,s)=>a+((u.hold[s.id]?.q||0)-(u.short?.[s.id]?.q||0))*s.ref,0);
 const floating=(h,sh,ref)=>h?h.q*ref-h.grossBasis:sh?sh.grossBasis-sh.q*ref:0;
 function pnlBreakdown(u){
  const {realized,delisting,unallocated,from}=u.pnlLedger;
  return {realized,floating:state.stocks.reduce((n,s)=>n+floating(u.hold[s.id],u.short?.[s.id],s.ref),0),fees:0-u.fees,delisting,unallocated,from,total:equity(u)-u.baseline};
 }
 for(const u of Object.values(state.users)){
  if(u.kind==='群友'&&u.carry&&!u.carryFee){u.carryFee={limit:carryFeeBudget(u.carry),used:0};upgraded=true;}
  if(u.kind!=='群友'||u.pnlLedger)continue;
  const hasHistory=u.fees>0||equity(u)!==u.baseline||Object.keys(u.hold).length>0||Object.keys(u.short||{}).length>0;
  for(const s of state.stocks){
   if(u.hold[s.id])u.hold[s.id].grossBasis=u.hold[s.id].q*s.ref;
   if(u.short?.[s.id])u.short[s.id].grossBasis=u.short[s.id].q*s.ref;
  }
  u.pnlLedger={realized:0,delisting:0,unallocated:equity(u)-u.baseline+u.fees,...(hasHistory?{from:clock()}: {})};
  if(!u.dayStart)u.dayStart={value:equity(u),fees:u.fees,fills:u.fills||0,pnlParts:pnlBreakdown(u)};
  else if(hasHistory)u.dayStart.pnlParts=pnlBreakdown(u);
  upgraded=true;
 }
 function bookPnl(u,s,action,total,q){
  if(!u.pnlLedger)return;
  const long=action==='buy'||action==='sell',positions=long?u.hold:(u.short??={});
  if(action==='buy'||action==='short'){
   const p=positions[s.id]??=(long?{q:0,cost:0}:{q:0,proceeds:0,margin:0});
   p.grossBasis=(p.grossBasis||0)+total;
  }else{
   const p=positions[s.id],basis=Math.round(p.grossBasis*q/p.q);
   p.grossBasis-=basis;
   u.pnlLedger.realized+=long?total-basis:basis-total;
  }
 }
 function closingQuotes(){
  return state.stocks.map(s=>{
   const last=s.candles.filter(c=>c.t>=state.at-60000).map(c=>c.c).sort((a,b)=>a-b);
   const mid=last.length?last[Math.floor(last.length/2)]:s.ref,liq=liquidity(s),[lo,hi]=bands(s);
   return {id:s.id,down:Math.min(mid,s.ref),up:Math.max(mid,s.ref),liq,lo,hi};
  });
 }
 function exitValue(u,marks){
  let perk=Math.max(0,(u.carryFee?.limit||0)-(u.carryFee?.used||0));
  const exitFee=(p,q,side)=>{const full=fee(p,q,side),saved=feeDiscount(full,perk);perk-=saved;return full-saved;};
  let value=u.cash;
  for(const m of marks){
   const long=u.hold[m.id]?.q||0,short=u.short?.[m.id]?.q||0;
   const width=q=>.012/m.liq+Math.min(.025,Math.max(0,q-67*m.liq)/Math.max(1,67*m.liq)*.008);
   if(long){const price=limit(Math.floor(m.down*(1-width(long))),m.lo,m.hi);value+=price*long-exitFee(price,long,'sell');}
   if(short){const price=limit(Math.ceil(m.up*(1+width(short))),m.lo,m.hi);value-=price*short+exitFee(price,short,'buy');}
  }
  return value;
 }
 function fill(a,b,p,q,s,aggressor){
  const buyer=get(a.user),seller=get(b.user),total=p*q,buyFee=fee(p,q),sellFee=fee(p,q,'sell');
  const applyPerk=(u,gross)=>{if(!u.carryFee)return 0;const saved=feeDiscount(gross,u.carryFee.limit-u.carryFee.used);u.carryFee.used+=saved;return saved;};
  const db=applyPerk(buyer,buyFee),ds=applyPerk(seller,sellFee),fb=buyer.id===maker?0:buyFee-db,fs=seller.id===maker?0:sellFee-ds;
  bookPnl(buyer,s,a.intent==='cover'?'cover':'buy',total,q);
  bookPnl(seller,s,b.intent==='short'?'short':'sell',total,q);
  buyer.cash-=total+fb;seller.cash+=total-fs;buyer.fees+=fb;seller.fees+=fs;state.burn+=fb+fs;
  state.totalVolume+=q;state.dayStats.volume+=q;state.dayStats.fees+=fb+fs;
  for(const u of [buyer,seller])if(u.kind==='群友'&&!state.dayStats.human.includes(u.id))state.dayStats.human.push(u.id);
  if(a.intent==='cover'){
   const j=buyer.short[s.id];j.margin-=Math.floor(j.margin*q/j.q);j.proceeds-=Math.floor(j.proceeds*q/j.q);j.q-=q;if(!j.q)delete buyer.short[s.id];
  }else{const h=buyer.hold[s.id]??={q:0,cost:0};h.q+=q;h.cost+=total+fb;}
  if(b.intent==='short'){
   const book=seller.short??={},j=book[s.id]??={q:0,proceeds:0,margin:0};j.q+=q;j.proceeds+=total-fs;j.margin+=q*Math.ceil(p*1.5);
  }else{const j=seller.hold[s.id];j.cost-=Math.round(j.cost*q/j.q);j.q-=q;if(!j.q)delete seller.hold[s.id];}
  a.qty-=q;b.qty-=q;s.last=p;s.vol+=q;
  if(aggressor.user!==maker){const sign=aggressor.side==='buy'?1:-1,impact=Math.min(.004,q*.00006)/liquidity(s);s.impulse=limit(s.impulse+sign*impact,-.025,.025);}
  const trade={id:++state.seq,t:clock(),symbol:s.id,price:p,qty:q,buy:buyer.name,sell:seller.name,buyer:buyer.id,seller:seller.id,fb,fs,short:b.intent==='short',cover:a.intent==='cover',forced:a.forced||undefined};
  state.trades.unshift(trade);if(state.trades.length>350)state.trades.pop();
  if([buyer,seller].some(u=>u.kind==='群友')){
   state.humanTape.unshift(trade);if(state.humanTape.length>30)state.humanTape.pop();
   for(const [u,o,f,discount] of [[buyer,a,fb,db],[seller,b,fs,ds]])if(u.kind==='群友'){
    u.fills=(u.fills||0)+1;
    const receipts=u.receipts??=[];
    receipts.unshift({id:trade.id,orderId:o.id,t:trade.t,symbol:s.id,name:s.name,kind:o.intent||o.side,price:p,qty:q,amount:total,fee:f,forced:!!o.forced,...(discount?{discount}:{})});
    if(receipts.length>32)receipts.pop();
   }
  }
  return [fb,fs];
 }
 function order(id,{symbol,side:action,price,qty},internal=false,forced=false){
  const u=get(id),s=stock(symbol);
  const side=action==='short'?'sell':action==='cover'?'buy':action;
  if(!u||(!internal&&u.kind!=='群友'))throw Error('请先入市');
  if(!s||!['buy','sell'].includes(side)||!Number.isInteger(price)||!Number.isInteger(qty)||qty<1||qty>MAX_Q)throw Error('请检查股票、限价和股数');
  if(!left())throw Error('本赛季已收盘');if(s.halt>state.tick)throw Error('该股临时停牌');
  const [lo,hi]=bands(s);if(price<lo||price>hi)throw Error('限价超出当日涨跌停范围');
  if(open(id).length>=(id===maker?Math.max(48,state.stocks.length*4):24))throw Error('挂单数量已达上限');
  if(open(id,symbol).some(x=>x.side!==side&&(side==='buy'?price>=x.price:price<=x.price)))throw Error('价格会与自己的挂单交叉，请先撤单');
  let lock;
  if(action==='short'){
   if(open(id,symbol).some(o=>o.intent==='cover'))throw Error('请先撤销该股的买回委托');
   if(holding(id,symbol)||open(id,symbol).some(o=>o.side==='buy'&&o.intent!=='cover'))throw Error('先卖出同股多仓并撤销买单');
   if(borrowFree(symbol)<qty)throw Error('可借股数不足');
   if(hi*((shortAt(id,symbol)?.q||0)+qty+open(id,symbol).filter(o=>o.intent==='short').reduce((n,o)=>n+o.qty,0))>positionLimit)throw Error('该股超过 '+(positionLimit/100).toLocaleString('zh-CN')+' Token 币空仓上限');
   lock=Math.ceil(hi*.5)+fee(hi,1,'sell')+1;
   if(cashFree(id)<qty*lock)throw Error('可用币不足以冻结做空保证金');
  }else if(action==='cover'){
   if(open(id,symbol).some(o=>o.intent==='short'))throw Error('请先撤销该股的做空委托');
   const pos=shortAt(id,symbol),already=open(id,symbol).filter(o=>o.intent==='cover').reduce((n,o)=>n+o.qty,0);
   if(!pos||qty+already>pos.q)throw Error('可买回股数不足');
   lock=Math.max(0,reserve(price)-Math.floor(pos.margin/pos.q));
   if((!forced&&cashFree(id)<qty*lock)||u.cash-frozen(id)<qty*reserve(price))throw Error('可用币不足以买回');
  }else if(side==='buy'){
   if(shortAt(id,symbol)?.q||open(id,symbol).some(o=>o.intent==='short'))throw Error('已有空仓或做空委托，请用买回');
   const per=id===maker?price:reserve(price);
   if(cashFree(id)<qty*per)throw Error('可用 Token 币不足');
   if(id!==maker&&Math.max(s.ref,price)*(holding(id,symbol)+qty+open(id,symbol).filter(o=>o.side==='buy').reduce((a,o)=>a+o.qty,0))>positionLimit)throw Error('该股超过 '+(positionLimit/100).toLocaleString('zh-CN')+' Token 币仓位上限');
  }else if(holding(id,symbol)-locked(id,symbol)<qty)throw Error('可卖股数不足');
  const o={id:++state.seq,user:id,symbol,side,intent:action,price,qty,at:clock(),...(lock===undefined?{}:{reserve:lock}),...(forced?{forced:true}:{})};
  const contra=open(null,symbol).filter(x=>x.side!==side&&x.user!==id&&(side==='buy'?x.price<=price:x.price>=price))
   .sort((a,b)=>(side==='buy'?a.price-b.price:b.price-a.price)||Number(a.user===maker)-Number(b.user===maker)||a.id-b.id);
  let amount=0,fees=0;
  for(const x of contra){if(!o.qty)break;const q=Math.min(x.qty,o.qty);amount+=x.price*q;fees+=side==='buy'?fill(o,x,x.price,q,s,o)[0]:fill(x,o,x.price,q,s,o)[1];}
  state.orders=state.orders.filter(x=>x.qty>0);if(o.qty)state.orders.push(o);return {id:o.id,filled:qty-o.qty,remaining:o.qty,amount,fees};
 }
 function submit(id,input){
  const {clientId,clientAt,symbol,side,price,qty,marketSeason}=input;
  if(marketSeason!==undefined&&marketSeason!==state.season)throw Error('赛季已切换，请重新确认报价后下单');
  if(clientId===undefined)return commit(()=>order(id,input));
  if(typeof clientId!=='string'||!/^[a-zA-Z0-9-]{12,64}$/.test(clientId))throw Error('委托请求号无效');
  const key=JSON.stringify([symbol,side,price,qty]),u=get(id);
  const previous=u?.orderKeys?.find(x=>x.clientId===clientId);
  if(previous){
   if(previous.key!==key)throw Error('同一个委托请求号不能用于不同订单');
   return {...previous.result,replay:true};
  }
  if(clientAt!==undefined){
   const time=clock();
   if(!Number.isSafeInteger(clientAt)||clientAt>time+5000||clientAt<time-600000||clientAt<=(u?.orderKeyFloor??0))
    throw Error('这笔请求已过重试期限，请先查看我的委托与成交，再重新下单');
  }
  return commit(()=>{
   const result=order(id,input),history=get(id).orderKeys??=[];
   history.unshift({clientId,key,result,clientAt});
   if(history.length>64){const past=history.pop();if(past.clientAt)get(id).orderKeyFloor=Math.max(get(id).orderKeyFloor||0,past.clientAt);}
   return result;
  });
 }
 function quote(s){
  if(s.halt>state.tick||!left())return;
  const [lo,hi]=bands(s),liq=liquidity(s),spread=Math.max(3,Math.round(s.ref*.012/liq));
  for(const [depth,base] of [[1,42],[2,25]]){
   const size=Math.max(1,Math.floor(base*liq));
   const bid=s.ref-spread*depth,ask=s.ref+spread*depth;
   if(bid>=lo){const q=Math.min(size,Math.floor((get(maker).cash-frozen(maker))/bid));if(q>0)order(maker,{symbol:s.id,side:'buy',price:bid,qty:q},true);}
   if(ask<=hi){const q=Math.min(size,holding(maker,s.id)-locked(maker,s.id));if(q>0)order(maker,{symbol:s.id,side:'sell',price:ask,qty:q},true);}
  }
 }
 function publish(e,run,story,stage,outcome,breaking=false){
  const [label,body,delta]=story,estimateChanges=[];
  for(const id of run.symbols){
   const s=stock(id),factor=e.sectors?[1,.76,.59][e.sectors.indexOf(s.sector)]??.6:id===run.symbols[0]||e.scope[0]==='*'?1:e.id==='ore'&&stage==='待确认'?-.75:.63;
   const effect=delta*factor,prior=s.anchor;
   s.anchor=Math.max(180,Math.round(s.anchor*(1+effect)));s.impulse=limit(s.impulse+effect*.20,-.034,.034);
   if(outcome)estimateChanges.push(Math.round(10000*(s.anchor-prior)/prior));
   if(breaking)s.jump=effect*.54;
  }
  const target=run.symbols.length===1?stock(run.symbols[0]).name:'';
  state.news.unshift({id:++state.seq,t:clock(),tick:state.tick,event:run.id,symbol:run.symbols[0],symbols:run.symbols,
   title:(target?target+' · ':'')+(breaking?e.open[0]+'：':'')+label,body,category:e.label,stage,outcome,breaking,sentiment:Math.sign(delta),due:stage==='待确认'?run.due:null,dueAt:stage==='待确认'?run.dueAt:null,
   ...(estimateChanges.length?{estimateRange:[Math.min(...estimateChanges),Math.max(...estimateChanges)]}:{})});
  if(state.news.length>60)state.news.pop();
  if(outcome&&!breaking)resolveForecast(run.id,outcome);
 }
 function vote(u,id,choice){
  if(u?.kind!=='群友'||!Number.isSafeInteger(id)||!OUTCOME_CHOICES.includes(choice))throw Error('请选择一个有效的事件结果');
  if(!left()||!state.events.some(x=>x.id===id&&x.due>state.tick&&(x.dueAt==null||x.dueAt>clock())))throw Error('这个事件已经结束');
  if(state.forecasts[id]?.votes[u.id])throw Error('你的判断已提交，每人每个事件只能选一次');
  commit(()=>{const box=state.forecasts[id]??={votes:{},result:null};box.votes[u.id]=choice;});
 }
 function resolveForecast(id,outcome){
  const box=state.forecasts[id];if(!box||box.result)return;box.result=outcome;
  if(outcome==='取消')return;
  for(const [uid,guess] of Object.entries(box.votes)){const u=get(uid);if(!u)continue;
   const stat=u.forecast??={right:0,done:0};stat.done++;if(guess===outcome)stat.right++;
  }
 }
 const shellChance=risk=>risk==='高风险'?.15:.03;
 function listCompany(){
  for(const s of state.stocks.filter(s=>s.shellAt&&s.shellAt<=state.tick)){
   state.news.unshift({id:++state.seq,t:clock(),tick:state.tick,category:'退市',stage:'已揭晓',outcome:'大幅利空',delisting:true,breaking:true,due:null,sentiment:-1,symbol:s.id,symbols:[s.id],title:s.name+' · 挂牌后紧急退市',body:'挂牌后复核发现公司无有效经营资产。未成交单撤销，多仓按 0 结算；若有空仓则按 0 结清。'});
   delist(s,'空壳公司退市');
  }
  const ready=q=>q.due<=state.tick||(q.dueAt!=null&&q.dueAt<=clock());
  for(const q of state.ipoQueue.filter(ready)){
   const x=names.find(x=>x[0]===q.symbol);if(!x||state.stocks.length>=18)continue;
   const s=makeStock(x,0,clock(),get(maker),true);
   s.ipoRisk=q.risk;s.announcedAt=q.announcedAt;s.borrowUntil=state.tick+Math.ceil(30000/tickMs);
   if(rng()<shellChance(q.risk))s.shellAt=state.tick+1;
   state.stocks.push(s);state.listed.push(s.id);
   state.eventBag.push(...events.filter(e=>e.scope.length===1&&e.scope[0]===s.id&&!e.bankruptcy).map(e=>e.id));
   state.news.unshift({id:++state.seq,t:clock(),tick:state.tick,category:'上市',stage:'已挂牌',listing:true,symbol:s.id,symbols:[s.id],title:s.name+' · 今日挂牌',body:s.sector+'板块，'+q.risk+'。已开始报价；挂牌后的前 30 秒无法借券做空。'});
  }
  state.ipoQueue=state.ipoQueue.filter(q=>!ready(q));
  if(state.tick>=state.ipoAt&&state.stocks.length+state.ipoQueue.length<18&&left()>3*dayMs){
   const waiting=names.filter(x=>!state.listed.includes(x[0])&&!state.ipoQueue.some(q=>q.symbol===x[0]));
   if(waiting.length){
    const x=waiting[Math.floor(rng()*waiting.length)],days=Math.min(2+Math.floor(rng()*3),Math.floor(left()/dayMs)-1);
    const announcedAt=clock(),due=state.tick+Math.ceil(days*dayMs/tickMs),dueAt=announcedAt+days*dayMs,risk=rng()<.32?'高风险':'常规风险';
    state.ipoQueue.push({symbol:x[0],due,dueAt,risk,announcedAt});state.ipoAt=state.tick+540+Math.floor(rng()*397);
    state.news.unshift({id:++state.seq,t:announcedAt,tick:state.tick,category:'上市',stage:'上市预告',listing:true,ipoDue:due,ipoDueAt:dueAt,symbol:x[0],symbols:[x[0]],title:x[1]+' · 上市预告',body:x[2]+'板块，主营「'+x[4]+'」，'+risk+'；预计 '+days+' 个游戏日后挂牌。发行参考价 '+(x[3]/100).toFixed(2)+'；该档位空壳复核失败概率 '+Math.round(shellChance(risk)*100)+'%，目前尚未开始交易。'});
   }
  }
  if(state.news.length>60)state.news.length=60;
 }
 function delist(s,reason='破产退市',currentEvent){
  const orders=state.orders.filter(o=>o.symbol===s.id);
  state.orders=state.orders.filter(o=>o.symbol!==s.id);
  for(const u of Object.values(state.users)){
   const h=u.hold[s.id],sh=u.short?.[s.id],removed=orders.filter(o=>o.user===u.id).length;
   if(u.kind==='群友'&&(h||sh||removed)){
    const pnl=(sh?.grossBasis||0)-(h?.grossBasis||0);
    u.pnlLedger.delisting+=pnl;
    const log=u.corporate??=[];
    log.unshift({symbol:s.id,name:s.name,t:clock(),reason,long:h?.q||0,longCost:h?.cost||0,short:sh?.q||0,shortProceeds:sh?.proceeds||0,marginReleased:sh?.margin||0,removed,pnl});
    if(log.length>20)log.pop();
   }
   delete u.hold[s.id];if(u.short)delete u.short[s.id];
  }
  state.stocks=state.stocks.filter(x=>x.id!==s.id);
  state.delisted.unshift({id:s.id,name:s.name,sector:s.sector,t:clock(),reason,last:s.ref,vol:s.vol,listedAt:s.listedAt,announcedAt:s.announcedAt,ipoRisk:s.ipoRisk});
  const obsolete=state.events.filter(e=>e.id!==currentEvent&&e.symbols.length===1&&e.symbols[0]===s.id);
  for(const e of obsolete){
   resolveForecast(e.id,'取消');
   state.news.unshift({id:++state.seq,event:e.id,t:clock(),tick:state.tick,category:'退市',stage:'已取消',symbol:s.id,symbols:[s.id],title:s.name+' · 原公告取消',body:'公司已经退市，原待揭晓事件取消，参与竞猜不计对错。'});
  }
  if(obsolete.length){const ids=new Set(obsolete.map(x=>x.id));state.events=state.events.filter(x=>!ids.has(x.id));}
  if(state.news.length>60)state.news.length=60;
  if(state.stocks.length<10)state.ipoAt=Math.min(state.ipoAt,state.tick+18+Math.floor(rng()*14));
 }
 const activeSymbols=e=>e.sectors?state.stocks.filter(s=>e.sectors.includes(s.sector)).map(s=>s.id):e.scope[0]==='*'?state.stocks.map(s=>s.id):e.scope.filter(id=>stock(id));
 function advanceShocks(){
  state.shockLiquidity=(state.shockLiquidity||[]).filter(x=>x.until>state.tick);
  if(state.tick<(state.shockAt??45))return;
  state.shockAt=state.tick+29+Math.floor(rng()*25);
  state.shockBag=(state.shockBag||[]).filter(id=>shocks.some(e=>e.id===id&&activeSymbols(e).length));
  if(!state.shockBag.length)state.shockBag=shocks.filter(e=>activeSymbols(e).length).map(e=>e.id);
  const [kind]=state.shockBag.splice(Math.floor(rng()*state.shockBag.length),1),e=shocks.find(x=>x.id===kind);
  if(!e)return;
  const symbols=activeSymbols(e).filter(id=>stock(id).halt<=state.tick);
  if(!symbols.length){state.shockAt=state.tick+12;return;}
  const result=drawOutcome(e,rng);
  if(!result.story[2])state.shockLiquidity.push({until:state.tick+2,thin:.76,symbols});
  else if(e.thin&&result.story[2]<0)state.shockLiquidity.push({until:state.tick+7,thin:e.thin,symbols});
  publish(e,{id:++state.seq,symbols},result.story,'已揭晓',result.label,true);
 }
 function advanceEvents(){
  const ready=x=>x.due<=state.tick||(x.dueAt!=null&&x.dueAt<=clock());
  for(const run of state.events.filter(ready).sort((a,b)=>a.due-b.due||a.id-b.id)){
   if(!state.events.some(x=>x.id===run.id))continue;
   const e=eventById.get(run.type);if(!e)continue;
   const live=run.symbols.filter(id=>stock(id));
   if(!live.length){resolveForecast(run.id,'取消');state.news.unshift({id:++state.seq,event:run.id,t:clock(),tick:state.tick,category:e.label,stage:'已取消',symbol:run.symbols[0],symbols:run.symbols,title:'原事件取消',body:'相关公司已退市，未揭晓事件取消。'});continue;}
   if(e.halt)for(const id of live)stock(id).halt=0;
   const outcome=drawOutcome(e,rng), bankrupt=e.bankruptcy&&outcome.label==='大幅利空';
   if(bankrupt){
    const s=stock(live[0]);publish(e,{...run,symbols:live},['债务重组失败 · 破产退市',s.name+'终止交易；未成交单撤销，多仓按 0 结算，空仓按 0 买回并释放保证金。',0],'已揭晓','大幅利空');
    state.news[0].sentiment=-1;state.news[0].delisting=true;delist(s,'破产退市',run.id);
   }else publish(e,{...run,symbols:live},outcome.story,'已揭晓',outcome.label);
  }
  state.events=state.events.filter(x=>!ready(x));
  const visible=new Set([...state.events.map(e=>e.id),...state.news.map(n=>n.event)]);
  for(const id of Object.keys(state.forecasts))if(!visible.has(Number(id)))delete state.forecasts[id];
  if(state.tick<state.eventAt-1)return;
  if(!state.teaser){
   const eligible=e=>!(e.scope.length||e.sectors)||activeSymbols(e).length>0;
   state.eventBag=state.eventBag.filter(id=>{const e=eventById.get(id);return e&&eligible(e);});
   if(!state.eventBag.length)state.eventBag=events.filter(e=>!e.bankruptcy&&eligible(e)).map(e=>e.id);
   const distressed=state.stocks.filter(s=>s.ref<names.find(x=>x[0]===s.id)[3]*.92&&s.halt<=state.tick&&!state.events.some(e=>e.type==='solvency-'+s.id));
   const forced=state.eventBag.length===1&&state.eventBag[0].startsWith('solvency-');
   const type=!forced&&state.stocks.length>6&&distressed.length&&rng()<.12?'solvency-'+distressed[Math.floor(rng()*distressed.length)].id:state.eventBag.splice(Math.floor(rng()*state.eventBag.length),1)[0];
   const e=eventById.get(type),pool=state.stocks.filter(s=>s.halt<=state.tick);
   if(!e||!pool.length){state.eventAt=state.tick+2;return;}
   state.teaser={type,symbols:e.scope.length||e.sectors?activeSymbols(e):[pool[Math.floor(rng()*pool.length)].id]};
  }
  if(state.tick<state.eventAt)return state.teaser;
  const {type,symbols:planned}=state.teaser;delete state.teaser;
  const symbols=planned.filter(id=>stock(id));
  state.eventAt=state.tick+7+Math.floor(rng()*5);
  if(!symbols.length)return;
  const e=eventById.get(type),delay=e.halt?11+Math.floor(rng()*6):17+Math.floor(rng()*13);
  const run={id:++state.seq,type,symbols,due:state.tick+delay,dueAt:clock()+delay*tickMs};
  if((seasonDays*dayMs-(state.at-state.started))<(run.due-state.tick+1)*tickMs)return;
  if(e.halt){
   for(const id of symbols)stock(id).halt=run.due;
   state.orders=state.orders.filter(o=>!symbols.includes(o.symbol));
  }
  state.events.push(run);publish(e,run,e.open,'待确认');
 }
 function humanJoin(name){
  name=String(name??'').normalize('NFKC').trim();
  if(!/^[\p{L}\p{N}· _-]{2,16}$/u.test(name))throw Error('昵称请用 2–16 个汉字、字母或数字');
  if(Object.values(state.users).some(u=>u.name.toLowerCase()===name.toLowerCase()))throw Error('该昵称已有人使用');
  const token=randomBytes(32).toString('hex');commit(()=>allocate(name,{token}));return token;
 }
 function allocate(name,identity){
  if(Object.values(state.users).filter(u=>u.kind==='群友').length>=74)throw Error('本测试房间已满');
  if(!left())throw Error('本赛季已收盘，请等下一季');
  const u=Object.assign(makeUser(randomUUID(),name,'群友'),identity);
  state.users[u.id]=u;state.grants+=START;return u;
 }
 function linkedPlayer(key){return typeof key==='string'&&key?Object.values(state.users).find(u=>u.ownerKey===key):null;}
 function guestBots(){return Object.values(state.users).filter(u=>u.kind==='自带机器人');}
 function guestBot(owner){return guestBots().find(u=>u.marketBot.owner===owner);}
 function inviteGuest(owner,bot,keyHash){
  if(!realm||!linkedPlayer(owner)||!left())throw Error('请在本季开盘时先入市');
  return commit(()=>{
   let seat=guestBot(owner);
   if(seat?.marketBot.enabled)throw Error('请先暂停已入场的机器人');
   if(!seat){
    if(guestBots().length>=24)throw Error('机器人席位已满');
    const id=randomUUID();seat=state.users[id]=makeUser(id,'','自带机器人');state.grants+=START;
   }
   const shortName=Array.from(String(bot.name||'机器人')).slice(0,22).join('');
   const stem=shortName.endsWith('机器人')?shortName:shortName+' · 机器人';
   let label=stem,i=2;
   while(Object.values(state.users).some(u=>u!==seat&&u.name===label))label=stem+' '+i++;
   seat.name=label;
   const previous=seat.marketBot;
   seat.marketBot={owner,botId:bot.id,mode:bot.mode,keyHash,enabled:true,lastAt:previous?.lastAt??null,last:previous?.last??null};
   return seat;
  });
 }
 function pauseGuest(owner){
  return commit(()=>{
   const seat=guestBot(owner);if(!seat)throw Error('没有已邀请的机器人');
   seat.marketBot.enabled=false;delete seat.marketBot.keyHash;
   state.orders=state.orders.filter(o=>o.user!==seat.id);
  });
 }
 function enterLinked(key,displayName){
  if(!realm||typeof key!=='string'||!key||key.length>128)throw Error('QQC 登录身份无效');
  const existing=linkedPlayer(key);if(existing)return existing;
  let stem=Array.from(String(displayName||'群友').normalize('NFKC').replace(/[^\p{L}\p{N}· _-]/gu,'').trim()).slice(0,12).join('');
  if(stem.length<2)stem='群友';
  let name=stem,i=2;const taken=new Set(Object.values(state.users).map(u=>u.name.toLowerCase()));
  while(taken.has(name.toLowerCase()))name=stem+'·'+i++;
  return commit(()=>allocate(name,{ownerKey:key}));
 }
 function cancel(id,oid){const i=state.orders.findIndex(o=>o.user===id&&o.id===oid);if(i<0)throw Error('没有可撤销的委托');state.orders.splice(i,1);}
 function bot(actor,tip){
  const id=actor.id,user=get(id);if(!user)return;
  const info=state.stocks.filter(s=>s.halt<=state.tick).map(s=>{
   const h=user.hold[s.id],q=h?.q||0,shortPos=user.short?.[s.id],prior=s.candles.slice(-9,-1),orders=open(null,s.id).filter(o=>o.user!==id),bids=orders.filter(o=>o.side==='buy'),asks=orders.filter(o=>o.side==='sell');
   const bid=Math.max(0,...bids.map(o=>o.price)),ask=Math.min(Infinity,...asks.map(o=>o.price)),near=Math.max(1,s.ref*.012);
   const b=bids.filter(o=>o.price>=bid-near).reduce((n,o)=>n+o.qty,0),a=asks.filter(o=>o.price<=ask+near).reduce((n,o)=>n+o.qty,0);
   const recent=s.candles.slice(-6),volatility=recent.length>1?recent.slice(1).reduce((n,c,i)=>n+Math.abs(c.c/recent[i].c-1),0)/(recent.length-1):0;
   return {s,q,shortQty:shortPos?.q||0,shortPnl:shortPos?1-s.ref*shortPos.q/shortPos.proceeds:0,pnl:q?(s.ref*q/h.cost)-1:0,m:s.ref/(s.candles.at(-4)?.c||s.ref)-1,short:s.ref/(s.candles.at(-2)?.c||s.ref)-1,slow:s.ref/(s.candles.at(-9)?.c||s.ref)-1,volatility,v:s.anchor/s.ref-1,day:s.ref/s.prev-1,liq:liquidity(s),borrow:borrowFree(s.id),bid,ask,bidDepth:b,askDepth:a,breakout:prior.length>0&&s.ref>Math.max(...prior.map(c=>c.c)),mean:prior.length?s.ref/(prior.reduce((n,c)=>n+c.c,0)/prior.length)-1:0,imbalance:(b-a)/Math.max(1,b+a),spread:bid&&Number.isFinite(ask)?(ask-bid)/s.ref:0,pending:state.events.some(e=>e.symbols.includes(s.id))};
  });
  if(!info.length)return;
  for(const row of info){
   const peers=info.filter(x=>x!==row&&x.s.sector===row.s.sector);
   row.sectorMove=peers.length?peers.reduce((n,x)=>n+x.m,0)/peers.length:row.m;
  }
  const recent=state.news[0];
  const exit=info.find(i=>i.shortQty&&(i.short>.009||i.v>.035||i.liq<.54));
  const target=tip?info.find(i=>tip.symbols.includes(i.s.id)):null, delta=tip?eventById.get(tip.type).open[2]:0;
  const weak=info.find(i=>!i.q&&!i.shortQty&&i.borrow>0&&i.m<-.022&&i.short<-.007&&i.liq>=.55);
  const action=exit?{item:exit,side:'cover'}:target&&delta?{item:target,side:delta<0?(target.q?'sell':'short'):target.shortQty?'cover':'buy'}:
    weak&&['reversal','scalp','breakout','fatigue','sector'].includes(actor.style)&&actor.variant!==0?{item:weak,side:'short'}:botIntent(actor,info,recent&&clock()-recent.t<tickMs*9?recent:null,rng);
  if(!action)return;
  const {item:{s,q,shortQty,liq,borrow,bid,ask},side,passive}=action, bookSide=side==='short'?'sell':side==='cover'?'buy':side;
  const opp=open(null,s.id).filter(o=>o.side!==bookSide&&o.user!==id).sort((a,b)=>bookSide==='buy'?a.price-b.price:b.price-a.price)[0];
  const [lo,hi]=bands(s), aim=s.ref+(bookSide==='buy'?-1:1)*Math.max(2,Math.floor(s.ref*.007));
  const queueAware=['passive','depth','spread'].includes(actor.style);
  const peg=queueAware?(bookSide==='buy'&&bid?Math.max(aim,bid+(actor.variant%3===0?1:0)):bookSide==='sell'&&Number.isFinite(ask)?Math.min(aim,ask-(actor.variant%3===0?1:0)):aim):aim;
  const price=passive?(bookSide==='buy'?Math.min(peg,(opp?.price??Infinity)-1):Math.max(peg,(opp?.price??-Infinity)+1)):opp?.price;
  if(!(price>=lo&&price<=hi))return;
  const size=Math.max(1,Math.floor((actor.size*.7+actor.variant)*liq*(action.scale??1)));
  const qty=side==='sell'?Math.min(q,size):side==='cover'?Math.min(shortQty,size):side==='short'?Math.min(size,8,borrow):size;
  const own=open(id,s.id);
  if(!qty||(passive&&own.length===1&&own[0].side===bookSide&&own[0].intent===side&&own[0].price===price))return;
  state.orders=state.orders.filter(o=>o.user!==id||o.symbol!==s.id);
  if(qty&&price)try{order(id,{symbol:s.id,side,price,qty},true);}catch{}
 }
 function maintainShorts(){
  for(const u of Object.values(state.users))for(const [symbol,pos] of Object.entries(u.short||{})){
   const s=stock(symbol);if(!s||s.halt>state.tick||pos.margin*100>=s.ref*pos.q*115)continue;
   const cancelled=open(u.id,symbol).length;
   if(cancelled)state.orders=state.orders.filter(o=>o.user!==u.id||o.symbol!==symbol);
   const sellers=open(null,symbol).filter(o=>o.side==='sell'&&o.user!==u.id);
   const price=Math.min(...sellers.map(o=>o.price));
   const depth=sellers.filter(o=>o.price===price).reduce((n,o)=>n+o.qty,0);
   const available=u.cash-(margin(u.id)-pos.margin)-frozen(u.id),qty=Math.min(pos.q,depth,Math.floor(available/reserve(price)));
   let result;
   if(qty>0){
    result=order(u.id,{symbol,side:'cover',price,qty},true,true);
    if(result.remaining)cancel(u.id,result.id);
   }
   if(u.kind==='群友'&&(cancelled||result?.filled)){
    const journal=u.shortRisk??=[];
    journal.unshift({symbol,name:s.name,t:clock(),cancelled,filled:result?.filled||0,amount:result?.amount||0,fees:result?.fees||0});
    if(journal.length>20)journal.pop();
   }
  }
 }
 function finishDay(){
  const d=state.dayStats,from=state.started+(d.day-1)*dayMs,to=from+dayMs;
  const relevant=state.news.filter(x=>x.t>=from&&x.t<to),ups=state.stocks.filter(s=>s.ref>s.prev).length,downs=state.stocks.filter(s=>s.ref<s.prev).length;
  state.reports.unshift({day:d.day,partial:d.partial,up:ups,down:downs,flat:state.stocks.length-ups-downs,volume:d.volume,fees:d.fees,traders:d.human.length,
   listings:relevant.filter(x=>x.stage==='已挂牌').length,delistings:relevant.filter(x=>x.delisting).length,breaking:relevant.filter(x=>x.breaking).length});
  if(state.reports.length>8)state.reports.pop();
  for(const u of Object.values(state.users).filter(x=>x.kind==='群友')){
   const parts=pnlBreakdown(u),value=equity(u),previous=u.dayStart??{value,fees:u.fees,fills:u.fills||0,pnlParts:parts},done=u.fills||0;
   const prior=previous.pnlParts||{realized:0,floating:0,fees:0,delisting:0};
   const change=Object.fromEntries(pnlParts.map(k=>[k,k==='fees'?previous.fees-u.fees:parts[k]-prior[k]]));
   const pnl=value-previous.value,unallocated=pnl-pnlParts.reduce((n,k)=>n+change[k],0);
   if(pnl||done!==previous.fills||pnlParts.some(k=>change[k])){
    const rows=u.dayLog??=[];
    rows.unshift({day:d.day,value,pnl,fees:u.fees-previous.fees,fills:done-previous.fills,pnlParts:{...change,unallocated,total:pnl}});
    if(rows.length>8)rows.pop();
   }
   u.dayStart={value,fees:u.fees,fills:done,pnlParts:parts};
  }
 }
 function step(){
  const now=clock();if(now<state.at+tickMs)return false;
  const since=now-state.started;
  if(!left()){if(!state.closed)commit(()=>{finishDay();state.closed=true;state.orders=[];});return false;}
  return commit(()=>{
  const oldDay=Math.floor((state.at-state.started)/dayMs),curDay=Math.floor(since/dayMs);
  if(curDay>oldDay){
   finishDay();state.dayStats={day:curDay+1,volume:0,fees:0,human:[],partial:false};state.orders=[];
   for(const s of state.stocks)s.prev=s.ref;
  }
  state.at=now;state.tick++;
  listCompany();
  if(!state.regime||state.tick>=state.regime.until){const power=(rng()-.5)*.005;state.regime={power,until:state.tick+16+Math.floor(rng()*18)};}
  const tip=advanceEvents();
  advanceShocks();
  state.orders=state.orders.filter(o=>o.user!==maker);
  for(const s of state.stocks){
   const o=s.ref,[lo,hi]=bands(s);
   if(s.halt<=state.tick){
    const basis=names.find(x=>x[0]===s.id)[3];s.anchor=Math.round(s.anchor+(basis-s.anchor)*.006);
    s.momentum=limit((s.momentum||0)*.78+(rng()-.5)*.006,-.011,.011);
    const flow=(rng()-.5)*.011+s.momentum+state.regime.power+s.impulse+(s.jump||0);delete s.jump;
    s.ref=limit(Math.round(o+(s.anchor-o)*.075+o*flow),lo,hi);
   }
   s.impulse*=.55;const c=s.ref,w=Math.max(1,Math.round(o*.003*rng()));
   s.candles.push({t:now,o,c,h:Math.min(hi,Math.max(o,c)+w),l:Math.max(lo,Math.min(o,c)-w)});if(s.candles.length>64)s.candles.shift();
   quote(s);
  }
  maintainShorts();
  if(bots){const i=((state.tick-1)*12)%cast.length;for(let k=0;k<12;k++)bot(cast[(i+k)%cast.length]);if(tip)for(const a of cast.filter(x=>x.style==='news'&&(x.variant===0||x.variant===2)))bot(a,tip);}
  return true;
  });
 }
 function player(token){return typeof token==='string'&&token.length===64?Object.values(state.users).find(u=>u.token===token):null;}
 function catalog(){
  const active=new Set(state.stocks.map(s=>s.id)),upcoming=new Map(state.ipoQueue.map(q=>[q.symbol,q])),retired=new Map(state.delisted.map(s=>[s.id,s]));
  return names.map(([id,name,sector,,product])=>{
   const q=upcoming.get(id),done=retired.get(id);
   return {id,name,sector,product,eventCount:companyEventCounts.get(id),status:active.has(id)?'trading':q?'upcoming':done?'retired':'pool',risk:q?.risk,due:q?.due,reason:done?.reason};
  });
 }
 function board(u){
  u=u?state.users[u.id]:null;
  const stocks=state.stocks.map(s=>({id:s.id,name:s.name,sector:s.sector,listedAt:s.listedAt,announcedAt:s.announcedAt,ipoRisk:s.ipoRisk,ref:s.ref,prev:s.prev,valuation:s.anchor,last:s.last,vol:s.vol,band:bands(s),liquidity:liquidity(s),borrow:borrowFree(s.id),halt:s.halt>state.tick,candles:s.candles,book:open(null,s.id).reduce((a,o)=>{const k=o.side;(a[k][o.price]??={price:o.price,qty:0,market:0}).qty+=o.qty;if(o.user===maker)a[k][o.price].market+=o.qty;return a;},{buy:{},sell:{}})}));
  for(const s of stocks)for(const side of ['buy','sell'])s.book[side]=Object.values(s.book[side]).sort((a,b)=>side==='buy'?b.price-a.price:a.price-b.price).slice(0,6);
  const rank=Object.values(state.users).filter(x=>x.kind==='群友').map(x=>({name:x.name,kind:x.kind,value:equity(x),pnl:equity(x)-x.baseline})).sort((a,b)=>b.pnl-a.pnl||a.name.localeCompare(b.name,'zh'));
  const marks=state.settlementMark===1?closingQuotes():null;
  const terminal=u=>marks?exitValue(u,marks):equity(u);
  const settlement={...settleHumans(Object.values(state.users).filter(x=>x.kind==='群友').map(x=>{const value=terminal(x);return {name:x.name,kind:x.kind,fees:x.fees,value,dungeonDeposits:x.dungeonDeposits,pnl:value-x.baseline,rawPnl:equity(x)-x.baseline};}),!left()),enabled:state.settlementEdition===1,pricing:marks?'exit-estimate':'reference'};
  if(!settlement.enabled){settlement.slots=0;settlement.positive=[];settlement.results=[];}
  const crews=Object.values(styles).map(x=>({kind:x.label,note:x.note,count:Object.values(state.users).filter(r=>r.kind===x.label).length}));
  const me=u?{name:u.name,cash:u.cash,free:cashFree(u.id),margin:margin(u.id),carry:u.carry||0,value:equity(u),pnl:equity(u)-u.baseline,fees:u.fees,forecast:u.forecast||{right:0,done:0},receipts:u.receipts||[],corporate:u.corporate||[],shortRisk:u.shortRisk||[],orders:open(u.id),hold:state.stocks.flatMap(s=>{const h=u.hold[s.id],sh=u.short?.[s.id];return h?[{symbol:s.id,name:s.name,q:h.q,free:h.q-locked(u.id,s.id),cost:h.cost,averagePrice:(h.grossBasis??h.cost)/h.q,costPrice:h.cost/h.q,mark:h.q*s.ref}]:sh?[{symbol:s.id,name:s.name,q:sh.q,free:sh.q-open(u.id,s.id).filter(o=>o.intent==='cover').reduce((n,o)=>n+o.qty,0),cost:sh.proceeds,averagePrice:(sh.grossBasis??sh.proceeds)/sh.q,costPrice:sh.proceeds/sh.q,mark:sh.q*s.ref,coverage:sh.margin/(sh.q*s.ref),short:true}]:[];})}:null;
  const power=state.regime?.power||0,marketTone=power>.0009?'偏多':power<-.0009?'偏空':'震荡';
  if(me){
   me.settlementPnl=terminal(u)-u.baseline;me.dayLog=u.dayLog||[];
   if(u.carryFee)me.carryFee={...u.carryFee,left:u.carryFee.limit-u.carryFee.used};
   if(u.pnlLedger){
    me.pnlBreakdown=pnlBreakdown(u);
    for(const p of me.hold)p.floating=floating(u.hold[p.symbol],u.short?.[p.symbol],stock(p.symbol).ref);
   }
  }
  const news=state.news.slice(0,32).map(n=>{
   const box=state.forecasts[n.event];if(!box)return n;
   const votes=Object.values(box.votes);
   return {...n,forecast:{count:votes.length,choices:Object.fromEntries(OUTCOME_CHOICES.map(x=>[x,votes.filter(v=>v===x).length])),mine:u?box.votes[u.id]??null:null}};
  });
  const tape=t=>t.map(({buyer,seller,...x})=>({...x,mine:!!u&&(u.id===buyer||u.id===seller)}));
  const upcoming=state.ipoQueue.flatMap(({symbol,due,dueAt,risk,announcedAt})=>{
   const x=names.find(x=>x[0]===symbol);
   return x?[{symbol,due,dueAt,risk,announcedAt,name:x[1],sector:x[2],openingPrice:x[3],product:x[4],shellRiskPct:Math.round(shellChance(risk)*100),prospectus:publicProspectus(x,state.season)}]:[];
  }).sort((a,b)=>(a.dueAt??state.at+(a.due-state.tick)*tickMs)-(b.dueAt??state.at+(b.due-state.tick)*tickMs));
  return {rules:{commissionBps,sellTaxBps,positionLimit:Number.isFinite(positionLimit)?positionLimit:null},season:state.season,revision:state.revision,tick:state.tick,tickMs,day:Math.min(seasonDays,1+Math.floor((clock()-state.started)/dayMs)),dayMs,dayEnd:state.started+dayMs*Math.min(seasonDays,1+Math.floor((clock()-state.started)/dayMs)),seasonEnd:state.started+dayMs*seasonDays,now:clock(),at:state.at,closed:!left(),poolSize:names.length,opening:state.opening,upcoming,delisted:state.delisted,stocks,rank,crews,marketTone,settlement,archives:state.archives,burn:state.burn,marketVolume:state.totalVolume,volumeComplete:state.volumeComplete,reports:state.reports,news,trades:tape(state.trades.slice(0,30)),humanTrades:tape(state.humanTape),me,dragon:state.dragon};
 }
 function dragonAction(x){if(x.side==='hold')return {filled:0};if(x.side==='cancel'){cancel(DRAGON,x.id);return {filled:0};}return order(DRAGON,x,true);}
 const reset=()=>commit(()=>{const prior=state, final=board(), closeAt=prior.started+dayMs*seasonDays;
  state=fresh(clock()>=closeAt&&clock()<closeAt+dayMs*seasonDays?closeAt:clock(),rng,openingIds,tickMs);state.season=prior.season+1;state.revision=prior.revision;state.realm=realm;
  state.archives=[{season:prior.season,burn:prior.burn,opening:prior.opening,top:final.rank.slice(0,3),settlement:final.settlement},...prior.archives].slice(0,5);
  state.dragon.enabled=prior.dragon.enabled;state.dragon.status=prior.dragon.enabled?'模型待决策':prior.dragon.status;
  for(const u of Object.values(prior.users).filter(u=>u.kind==='群友')){
   for(const bot of Object.values(state.users))if(bot.name===u.name)bot.name+='·人机';
   const carry=final.settlement.results.find(x=>x.name===u.name)?.carry||0;
   const principal=u.dungeonDeposits||0;
    state.users[u.id]={...makeUser(u.id,u.name,u.kind,START+principal+carry),dungeonDeposits:principal,token:u.token,...(u.ownerKey?{ownerKey:u.ownerKey}:{}),carry,...(carry?{carryFee:{limit:carryFeeBudget(carry),used:0}}:{})};state.grants+=START+principal+carry;
  }for(const s of state.stocks)quote(s);
  for(const u of Object.values(prior.users).filter(u=>u.kind==='自带机器人')){
   state.users[u.id]={...makeUser(u.id,u.name,u.kind),marketBot:{...u.marketBot,lastAt:null,last:null}};state.grants+=START;
  }
 });
 if(!state.tick&&!state.orders.length&&!state.closed){for(const s of state.stocks)quote(s);upgraded=true;}
 if(upgraded)write();
 return {get state(){return state;},now:clock,board,catalog,player,linkedPlayer,enterLinked,humanJoin,guestBots,guestBot,inviteGuest,pauseGuest,vote,cancel,order,submit,commit,write,step,dragonAction,reset,assertMoney(){return state.grants===state.burn+Object.values(state.users).reduce((a,u)=>a+u.cash,0);}};
}

return {DAY, OUTCOME_CHOICES, settleHumans, createMarket};
})();
G.createFishMarket = (record, persist) => {
  draft = record;
  try {
    return modules.engine.createMarket({file:'dungeon-market', realm:'dungeon-local',
      commissionBps:3, sellTaxBps:5, positionLimit:Infinity, persist});
  } finally { draft = undefined; }
};
})();
