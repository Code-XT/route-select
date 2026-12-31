/** Field strings per screen. All sub-fields are listed explicitly. */

const IMG = 'id,url,dims,sexual,violence,votecount';
const VN_IMG = `${IMG},thumbnail,thumbnail_dims`;

export const VN_CARD =
  `id,title,alttitle,image{${VN_IMG}},released,rating,votecount,length,length_minutes,developers{id,name}`;

export const VN_PAGE = [
  'id,title,alttitle',
  'titles{lang,title,latin,main,official}',
  'aliases,olang,devstatus',
  `image{${VN_IMG}}`,
  `screenshots{${VN_IMG}}`,
  'relations{id,title,relation,relation_official}',
  'tags{id,name,category,spoiler,rating,lie}',
  'developers{id,name}',
  'staff{id,name,role,note}',
  'va{note,character{id,name},staff{id,name}}',
  'description,length,length_minutes,length_votes,rating,average,votecount,popularity,released,languages,platforms',
].join(',');

export const CHAR_CARD = `id,name,original,image{${IMG}},vns{id,title,role,spoiler}`;

export const CHAR_PAGE = [
  'id,name,original,aliases,description',
  `image{${IMG}}`,
  'blood_type,sex,gender,birthday,height,weight,bust,waist,hips,cup,age',
  'traits{id,name,group_id,group_name,spoiler,lie,sexual}',
  'vns{id,title,role,spoiler}',
].join(',');

export const STAFF_PAGE =
  'id,aid,ismain,name,original,lang,gender,description,extlinks{url,label,name,id},aliases{aid,name,latin,ismain}';

export const PRODUCER_PAGE =
  'id,name,original,aliases,lang,type,description,extlinks{url,label,name,id}';

export const TAG_PAGE = 'id,name,aliases,description,category,searchable,applicable,vn_count';

export const TRAIT_PAGE =
  'id,name,aliases,description,searchable,applicable,sexual,group_id,group_name,char_count';

export const RELEASE_ROW =
  'id,title,alttitle,languages{lang,title,latin,mtl,main},platforms,released,minage,uncensored,official,patch,freeware,producers{id,name,developer,publisher},vns{id,title,rtype}';

export const VN_RELEASE = `${RELEASE_ROW},extlinks{url,label,name,id}`;

export const RELEASE_PAGE = [
  'id,title,alttitle',
  'languages{lang,title,latin,mtl,main}',
  'platforms',
  'media{medium,qty}',
  'released,minage,uncensored,official,patch,freeware,has_ero,notes',
  `images{${IMG},type}`,
  'vns{id,title,rtype}',
  'producers{id,name,developer,publisher}',
  'resolution,engine,voiced',
  'extlinks{url,label,name,id}',
].join(',');

export const QUOTE = 'id,quote,vn{id,title},character{id,name}';

export const ULIST_SLOT =
  `id,vote,notes,started,finished,added,lastmod,labels{id,label},vn{id,title,image{${VN_IMG}},released,rating,votecount,length,length_minutes,developers{id,name}}`;
